const fs = require(`fs`);

const files = fs.readdirSync(`./temporario`);
let todos = [];
const arquivos = files.filter(f => f.endsWith(`Z.json`));
for (let i = 0; i < arquivos.length; i++) {
    const arquivo = arquivos[i];
    const conteudo = JSON.parse(fs.readFileSync(`./temporario/${arquivo}`, { encoding: 'utf-8' }));
    todos = [...todos, ...conteudo];
}
const filtrados = todos.filter((a, i, arr) => i === arr.findIndex(ar => ar.url_espelho === a.url_espelho)).sort((a, b) => Number(a?.data?.replace(/\//g, '') ?? 0) < Number(b?.data?.replace(/\//g, '') ?? 0) ? 1 : -1);
console.log(filtrados.map(a => ({ data: a.data, domain: a.domain ?? a.dominio, espelho: a.url_espelho })).filter(a => Number(a?.data?.replace(/\//g, '') > 20251109)));	
