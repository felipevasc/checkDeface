const puppeteer = require('puppeteer');
const fs = require('fs');
const { resolverCaptchaAutomatico } = require('./resolver_captcha.js');
const fsPromises = require('fs').promises;
const path = require('path');

const obterLinkExtendido = async (aba, pagina) => {
    console.log("Obter link de", pagina)
    await aba.goto(pagina, { waitUntil: 'networkidle2', timeout: 60000 });
    await Promise.race([
        aba.waitForSelector('input[name="captcha"]', { timeout: 15000 }),
        aba.waitForSelector('iframe[src]:not([src=""])', { timeout: 15000 }),
    ]);
    let qtd = 0;
    do {
        const conteudo = await aba.content();
        const captcha = await aba.$('input[name="captcha"]');
        const iframe = await aba.$('iframe[src]:not([src=""])');
        if (captcha) {
            await resolverCaptcha(aba);
            qtd++;
        } else {
            const iframeSrc = await iframe.evaluate(el => el.src);
            const ul = await aba.$('li.deface0+li.deface0 ul');
            const notified = await ul.evaluate(u => u.getElementsByTagName("li")[0].childNodes[1].data);
            const domain = await ul.evaluate(u => u.getElementsByTagName("li")[1].childNodes[1].data);
            const ip = await ul.evaluate(u => u.getElementsByTagName("li")[2].childNodes[1].data);
            
            return {
                espelho: iframeSrc,
                notified,
                domain,
                ip
            };
        }
    } while(qtd < 5 && !iframe);
    //const iframe = await aba.waitForSelector('iframe[src]:not([src=""])', { timeout: 60000 });
}

const resolverCaptcha = async (aba) => {
    const captchaEstaVisivel1 = await aba.$('input[name="archivecaptcha"]');
    const captchaEstaVisivel2 = await aba.$('input[name="captcha"]');

    if (captchaEstaVisivel1 || captchaEstaVisivel2) {
        console.log('Extraindo imagem do CAPTCHA...');
        const imagemBase64 = await aba.evaluate(() => {
            const imagem = document.querySelector('#cryptogram');
            if (!imagem) return null;
            const canvas = document.createElement('canvas');
            canvas.width = imagem.width;
            canvas.height = imagem.height;
            const contexto = canvas.getContext('2d');
            contexto.drawImage(imagem, 0, 0);
            return canvas.toDataURL('image/png');
        });

        if (!imagemBase64) {
            console.error('Não foi possível encontrar a imagem do CAPTCHA na página.');
            return;
        }

        const dadosBase64 = imagemBase64.replace(/^data:image\/png;base64,/, "");
        const caminhoImagem = `captcha/1.png`;
        if (!fs.existsSync('captcha')) {
            fs.mkdirSync('captcha');
        }

        try {
            const files = fs.readdirSync('captcha');
            for (const file of files) {
                fs.unlinkSync(`captcha/${file}`);
            }
        } catch (err) {
            console.error('Erro ao limpar diretório de captcha:', err);
        }

        if (dadosBase64.length > 0) {
            console.log('Salvando imagem do CAPTCHA como', caminhoImagem);
            fs.writeFileSync(caminhoImagem, dadosBase64, 'base64');
        } else {
            console.log(`Erro ao obter a imagem`);
            return;
        }

        const stats = fs.statSync(caminhoImagem);
        if (!stats || !stats.size || stats.size < 10) {
            console.error(`Arquivo de imagem corrompido!`);
            return;
        }

        try {
            const solucaoCaptcha = await resolverCaptchaAutomatico();

            console.log(`Enviando a solução: "${solucaoCaptcha}"`);
            if (captchaEstaVisivel1) {
                await aba.type('input[name="archivecaptcha"]', solucaoCaptcha);
            } else {
                await aba.type('input[name="captcha"]', solucaoCaptcha);
            }
            await aba.click('input[type="submit"]');

            await aba.waitForNavigation({ waitUntil: 'networkidle2' });
            console.log('Formulário enviado. Verificando resultado...');

        } catch (error) {
            console.error('Falha no processo de resolução do CAPTCHA.');
        }
    } else {
        console.error('Captcha nao esta visivel!');
    }
}

const obterLinksPagina = async (navegador, pagina, publicados) => {
    console.log('Nova aba.');
    const aba = await navegador.newPage();
    await aba.setUserAgent({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        userAgentMetadata: {
            architecture: 'x64',
            model: '',
            platform: 'Windows',
            platformVersion: '10.0',
            mobile: false,
            bitness: '64'
        },
        platform: 'Win64'
    });

    let url = `https://zone-h.org/archive/filter=1/published=${publicados}/special=0/domain=gov.br/fulltext=1/page=${pagina}`;
    try {
        console.log(`Navegar para ${url}...`);
        await aba.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
        console.log(`Pagina aberta...`);

        let dadosExtraidos = null;
        let tentativasCaptcha = 0;
        const maxTentativas = 5;

        while (!dadosExtraidos && tentativasCaptcha < maxTentativas) {
            console.log(`Esperando ate que apareca #ldeface ou #propdeface na pagina (${tentativasCaptcha + 1}/${maxTentativas})...`);
            try {
                await Promise.race([
                    aba.waitForSelector('#ldeface', { timeout: 15000 }),
                    aba.waitForSelector('#propdeface', { timeout: 15000 }),
                ]);
            } catch (erro) {
                console.error('Erro: Nenhum elemento esperado (#ldeface ou #propdeface) foi encontrado na página.');
                await aba.close();
                return null;
            }
            const captchaVisivel = await aba.$('#propdeface');
            if (captchaVisivel) {
                if (tentativasCaptcha > maxTentativas) {
                    break;
                }
                tentativasCaptcha++;
                await resolverCaptcha(aba);
                continue;
            } else {
                console.log('Tabela de dados encontrada. Extraindo informações...');
                dadosExtraidos = await aba.evaluate(() => {
                    const tabela = document.querySelector('#ldeface');
                    if (!tabela) return [];
                    const resultados = [];
                    const linhas = tabela.querySelectorAll('tr:nth-child(n+2)');

                    linhas.forEach(linha => {
                        const celulas = linha.querySelectorAll('td');
                        if (celulas.length === 10) {
                            const dadosLinha = {
                                data: celulas[0].innerText.trim(),
                                notificador: {
                                    nome: celulas[1].innerText.trim(),
                                    url: celulas[1].querySelector('a')?.href || null
                                },
                                h: celulas[2].innerText.trim() !== '',
                                m: {
                                    eh_mass_deface: celulas[3].innerText.trim() === 'M',
                                    url_archive_ip: celulas[3].querySelector('a')?.href || null
                                },
                                r: celulas[4].innerText.trim() !== '',
                                pais: {
                                    nome: celulas[5].querySelector('img')?.title || null,
                                    url_imagem_bandeira: celulas[5].querySelector('img')?.src || null
                                },
                                eh_especial: !!celulas[6].querySelector('img'),
                                dominio: celulas[7].innerText.trim(),
                                so: celulas[8].innerText.trim(),
                                url_espelho: celulas[9].querySelector('a')?.href || null
                            };

                            resultados.push(dadosLinha);
                        }
                    });
                    return resultados;
                });
            }
        }

        if (!dadosExtraidos) {
            console.error(`Falha ao extrair dados após ${maxTentativas} tentativas de resolver o CAPTCHA.`);
        } else {
            for (let i = 0; i < dadosExtraidos.length; i++) {
                const dadosLinha = dadosExtraidos[i];
                if (dadosLinha.url_espelho) {
                    console.log("Dominio atual", dadosLinha.dominio)
                    const outrosAttr = await obterLinkExtendido(aba, dadosLinha.url_espelho)
                    dadosExtraidos[i] = { ...dadosExtraidos[i], ...outrosAttr };
                }
            }
        }

        return dadosExtraidos;

    } catch (erro) {
        console.error('Ocorreu um erro geral durante o scraping:', erro);
        throw erro;
    } finally {
        if (aba && !aba.isClosed()) {
            await aba.close();
        }
    }
}

let ultima_url_espelho = [];
const pastaArquivo = "./temporario";

const obterTodos = async () => {
    const ultimoArquivo = await obterUltimoArquivo(`${pastaArquivo}`)
    if (ultimoArquivo) {
        const conteudo = fs.readFileSync(`${pastaArquivo}/${ultimoArquivo}`)
        const jsonArquivo = JSON.parse(conteudo);
        ultima_url_espelho = jsonArquivo?.map(a => a.url_espelho.trim())
    }

    console.log(`-------------`,ultima_url_espelho);
    console.log('Abrir navegador...');
    const navegador = await puppeteer.launch({
        headless: true,
        ignoreHTTPSErrors: true,
	args: [
	 '--ignore-certificate-errors',
	]
    });

    let obtidos = [];
    for (let publicados = 0; publicados <= 1; publicados++) {

    for (let i = 1; i <= 5; i++) {
        let tentativas = 0;
        let dados = [];
        while (tentativas < 10) {
            try {
                dados = await obterLinksPagina(navegador, i, publicados);
                break;
            } catch (e) {
                tentativas++;
            }
        }
	if (!Array.isArray(dados)) {
	    dados = [];
	}
        const idx = dados?.findIndex(d => d['url_espelho'] && ultima_url_espelho?.some(u => u?.trim() === d['url_espelho']?.trim()));
      	console.log('-----------------', idx, ultima_url_espelho); 
        if (idx > -1) {
            obtidos = [...obtidos, ...dados];
            console.log(`D2`, dados, obtidos)
        } else {
            obtidos = [...obtidos, ...dados];
            console.log(`D2`, dados, obtidos)
        }
        if (idx > -1) {
            break;
        }
    }
    }
    obtidos = obtidos.sort((a,b) => Number(a?.data?.replace(/\//g, '') ?? 0) < Number(b?.data?.replace(/\//g, '') ?? 0) ? 1 : -1);
    const nomeArquivo = `./temporario/dados_${(new Date()).toJSON().replace(/[:.-]/g, '')}.json`;
    fs.writeFileSync(nomeArquivo, JSON.stringify(obtidos, null, 2));

    console.log('Fechando o navegador...');
    await navegador.close();
}

const obterUltimoArquivo = async (dirPath) => {
    try {
        const files = fs.readdirSync(dirPath);
        const fileDetails = await Promise.all(
            files.map(async (file) => {
                const filePath = path.join(dirPath, file);
                const stats = await fsPromises.stat(filePath);
		const arquivo = JSON.parse(fs.readFileSync(filePath, { encoding: 'utf-8' }));
                return {
                    name: file,
                    path: filePath,
                    mtimeMs: stats.mtimeMs,
                    isFile: stats.isFile(),
		    qtd: arquivo.length
                };
            })
        );

        const sortedFiles = fileDetails
            .filter(file => file.isFile)
	    .filter(file => file.qtd > 0)
            .sort((a, b) => b.mtimeMs - a.mtimeMs);

        if (sortedFiles.length > 0) {
            return sortedFiles[0].name;
        }

        return null;

    } catch (error) {
        console.error(`Erro ao processar o diretório "${dirPath}":`, error);
        throw error;
    }
}

obterTodos();
