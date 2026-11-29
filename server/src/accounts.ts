// Dono: A — Herculano (servidor)
// Contas salvas em disco: nome + senha, ouro, mochila, o progresso de cada herói (nível, magias, equipamento),
// os anúncios do mercado online e a progressão do mapa.
// O arquivo fica FORA da pasta do jogo (o deploy apaga arquivos extras com `rsync --delete`):
// por padrão em ~/hordas-data/dados.json, ou na pasta da variável HORDAS_DATA_DIR.
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { completeMythic } from "./game/mythics";
import type { SavedMap } from "./game/savedMap";
import { PASSWORD_MAX, PASSWORD_MIN, type Attributes,type EquipSlot, type HeroId, type ItemState, type SpellId } from "../../shared/src/protocol";

type Equipment = Partial<Record<EquipSlot, ItemState>>;

export interface Account {
  name: string;
  salt: string;
  hash: string; // senha embaralhada com scrypt: a senha em si nunca é guardada
  gold: number;
  bag: ItemState[];
  heroes: Partial<Record<HeroId, SavedHero>>; // cada herói tem seu nível e o que estava usando
}

export interface SavedHero {
  equipment: Equipment;
  level: number;
  xp: number;
  xpToNext: number;
  spells: Partial<Record<SpellId, number>>;
  attributes?: Attributes; // pontos de status gastos
}

export interface Listing {
  id: number;
  seller: string; // chave da conta
  price: number;
  item: ItemState;
}

const MAX_ACCOUNTS = 2000;
const MAX_FAILURES = 5; // senhas erradas seguidas antes de travar a conta
const LOCK_MS = 60_000;

const hashPassword = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password, salt, 32, (err, key) => (err ? reject(err) : resolve(key))));

export const accountKey = (name: string) => name.trim().toLocaleLowerCase("pt-BR");

export class Store {
  accounts = new Map<string, Account>();
  listings: Listing[] = [];
  nextListingId = 1;
  map: SavedMap | undefined; // progressão do mapa (savedMap.ts)
  ok = true; // false = a última gravação falhou (aparece em /stats)
  private file: string;
  private saved = ""; // último conteúdo gravado: não reescreve o disco à toa
  private failures = new Map<string, { count: number; until: number }>();

  constructor(dir = process.env.HORDAS_DATA_DIR || join(homedir(), "hordas-data")) {
    this.file = join(dir, "dados.json");
    try {
      mkdirSync(dir, { recursive: true });
      this.load();
    } catch (err) {
      this.ok = false;
      console.error("[contas] sem acesso à pasta de dados:", err);
    }
  }

  private load() {
    if (!existsSync(this.file)) return;
    const text = readFileSync(this.file, "utf8");
    try {
      const data = JSON.parse(text) as { accounts: [string, Account][]; listings: Listing[]; nextListingId: number; map?: SavedMap };
      this.accounts = new Map(data.accounts);
      this.listings = data.listings;
      this.nextListingId = data.nextListingId;
      this.map = data.map;
      for (const item of this.listings.map((l) => l.item)) completeMythic(item);
      for (const account of this.accounts.values()) {
        account.bag.forEach(completeMythic);
        for (const hero of Object.values(account.heroes)) Object.values(hero.equipment).forEach(completeMythic);
      }
      this.saved = text;
    } catch (err) {
      // arquivo estragado: guarda uma cópia para recuperar à mão, em vez de gravar por cima
      const copy = `${this.file}.estragado-${Date.now()}`;
      renameSync(this.file, copy);
      console.error(`[contas] dados ilegíveis, movidos para ${copy}:`, err);
    }
  }

  // grava num arquivo temporário e troca de uma vez: se o servidor cair no meio, o antigo continua inteiro
  save() {
    const text = JSON.stringify({ accounts: [...this.accounts], listings: this.listings, nextListingId: this.nextListingId, map: this.map });
    if (text === this.saved) return;
    try {
      writeFileSync(`${this.file}.novo`, text, { mode: 0o600 });
      renameSync(`${this.file}.novo`, this.file);
      this.saved = text;
      this.ok = true;
    } catch (err) {
      this.ok = false;
      console.error("[contas] falha ao salvar:", err);
    }
  }

  /** Entra numa conta; nome que não existe vira uma conta nova com essa senha. */
  async login(name: string, password: string): Promise<{ key: string } | { error: string }> {
    const key = accountKey(name);
    if (!key) return { error: "Digite um nome." };
    if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
      return { error: `A senha precisa ter de ${PASSWORD_MIN} a ${PASSWORD_MAX} caracteres.` };
    }
    const lock = this.failures.get(key);
    if (lock && lock.count >= MAX_FAILURES && Date.now() < lock.until) return { error: "Muitas tentativas. Espere 1 minuto." };

    if (!this.accounts.has(key)) {
      if (this.accounts.size >= MAX_ACCOUNTS) return { error: "O servidor não aceita contas novas." };
      const salt = randomBytes(16).toString("hex");
      const hash = (await hashPassword(password, salt)).toString("hex");
      // alguém pode ter criado o mesmo nome enquanto a senha era calculada: aí vale a conferência abaixo
      if (!this.accounts.has(key)) {
        this.accounts.set(key, { name: name.trim(), salt, hash, gold: 0, bag: [], heroes: {} });
        this.save();
        return { key };
      }
    }
    const account = this.accounts.get(key)!;
    const given = await hashPassword(password, account.salt);
    if (!timingSafeEqual(given, Buffer.from(account.hash, "hex"))) {
      const count = lock && Date.now() < lock.until ? lock.count + 1 : 1;
      this.failures.set(key, { count, until: Date.now() + LOCK_MS });
      return { error: "Senha errada para esse nome. Se a conta não é sua, escolha outro nome." };
    }
    this.failures.delete(key);
    return { key };
  }
}
