// Endereço da API. Se o site foi aberto pelo próprio backend (porta 3000), usa o mesmo endereço.
// Se foi aberto por outro servidor (Live Server na 5500, python na 8000...), chama http://localhost:3000.
const PORTA_API = '3000';

export const API_URL = location.port === PORTA_API ? '' : `http://localhost:${PORTA_API}`;

// Tempo máximo de espera de cada requisição (ms).
export const TEMPO_LIMITE = 10000;
