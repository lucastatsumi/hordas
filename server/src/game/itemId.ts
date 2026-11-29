// id de item não pode repetir nunca (itens ficam salvos entre partidas e reinícios): parte do relógio
let last = 0;
export const nextItemId = () => (last = Math.max(last + 1, Date.now() * 1000));
