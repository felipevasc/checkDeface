const readline = require('readline');
const { exec } = require('child_process');
const { verificarCaptcha } = require('./check_captcha.js');
const os = require('os');
const path = require('path');
const fs = require('fs');

const platform = os.platform();
let scriptName;
if (platform === 'win32') {
  scriptName = 'processar.bat';
} else if (platform === 'linux' || platform === 'darwin') {
  scriptName = 'processar.sh';
} else {
  console.error(`Erro: Sistema Operacional "${platform}" não é suportado.`);
  process.exit(1);
}
const scriptPath = path.join(__dirname, '..', 'imageJ', scriptName);

const resolverCaptchaManual = async (caminhoImagem) => {
    console.log(`--> DIGITR O CAPTCHA da imagem ${caminhoImagem}: `);

    const interfaceLeitura = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    return new Promise(resolucao => {
        interfaceLeitura.question('DIGITR O CAPTCHA da imagem: ', (texto) => {
            interfaceLeitura.close();
            resolucao(texto.trim());
        });
    });
}

async function resolverCaptchaAutomatico() {
    console.log(`Executar script: ${scriptPath}`);
    await new Promise((r, rj) => setTimeout(r, 1000));
    if (fs.existsSync(path.join(__dirname, '..', 'captcha', '1.png'))) {
    await new Promise((resolve, reject) => {
        exec(scriptPath, (error, stdout, stderr) => {
            if (error) {
                console.error(`Erro ao executar ./processar.sh: ${error.message}`);
                console.error(`stderr: ${stderr}`);
                return reject(error);
            }
            console.log(`Saída do script ./processar.sh: ${stdout}`);
            resolve(stdout);
        });
    });

    try {
        console.log('Chamando a função de verificação em ./check_captcha.js...');
        await new Promise((r, rj) => setTimeout(r, 1000));
        const solucao = await verificarCaptcha();
        console.log(`Solução do CAPTCHA obtida: "${solucao}"`);
        return solucao;
    } catch (erro) {
        console.error('Erro ao chamar verificarCaptcha:', erro);
        throw erro;
    }
    } else {
    	return "";
    }
}

module.exports = { resolverCaptchaAutomatico, resolverCaptchaManual }
