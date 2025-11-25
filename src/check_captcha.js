require('dotenv').config();
const fs = require('fs');
const OpenAI = require('openai');
const path = require('path');

const chaveAPI = process.env.OPENAI_API_KEY

if (!chaveAPI) {
  console.error("Erro: A variável de ambiente OPENAI_API_KEY não foi definida.");
  process.exit(1);
}

const openai = new OpenAI({
  apiKey: chaveAPI,
});

function imagemParaBase64(caminhoDoArquivo) {
  const dadosDoArquivo = fs.readFileSync(caminhoDoArquivo);
  return Buffer.from(dadosDoArquivo).toString('base64');
}

async function verificarCaptcha() {
  const promptDeTexto = `Your task is to perform Optical Character Recognition (OCR) on a set of images to decipher a hidden text sequence. You will be provided with multiple versions of a single source image, each processed with different filters and effects designed to isolate and clarify the characters.

Core Instructions:
Analyze and cross-reference all provided images to determine the most likely character in each position. A character that is obscured or ambiguous in one image may be clearly visible in another. Your final answer must be a single, consolidated result derived from this comparative analysis.

Constraints:

Valid Characters: The output must consist exclusively of uppercase English letters (A-Z).

Length: The final sequence must be exactly 4 or 5 characters long.

Critical Heuristics & Warnings:

Character Ambiguity: Be prepared to identify characters that are heavily distorted, rotated, skewed, overlapping, or partially outside the frame of view.

Prioritize Processed Images: Pay special attention to the final images in the set (e.g., images 5, 6, and 7), as they have been specifically processed to isolate character shapes. Treat every distinct visual fragment in these images as a potential character.

Precision Required: Exercise extreme caution when differentiating between similar characters. Specifically, focus on correctly identifying the letter 'A' and avoid confusing it with 'R' or 'P'.

Output Format:
Provide only the final character sequence. Do not include any explanations, greetings, or other extraneous text.`;
  
  console.log(`Enviando prompt: "${promptDeTexto}"`);
  console.log("Aguardando resposta...");

  try {
    const base = path.resolve(__dirname, '..', 'captcha');

    const imagem1Base64 = imagemParaBase64(path.join(base, '1.png'));
    const imagem2Base64 = imagemParaBase64(path.join(base, '2.png'));
    const imagem3Base64 = imagemParaBase64(path.join(base, '3.png'));
    const imagem4Base64 = imagemParaBase64(path.join(base, '4.png'));
    const imagem5Base64 = imagemParaBase64(path.join(base, '5.png'));
    const imagem6Base64 = imagemParaBase64(path.join(base, '6.png'));
    const imagem7Base64 = imagemParaBase64(path.join(base, '7.png'));

    const conclusaoChat = await openai.chat.completions.create({
      //model: "gpt-4.1-nano-2025-04-14",
      model: "gpt-5",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: promptDeTexto },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem1Base64}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem2Base64}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem3Base64}`
              }
            },{
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem4Base64}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem5Base64}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem6Base64}`
              }
            },
            {
              type: "image_url",
              image_url: {
                url: `data:image/png;base64,${imagem7Base64}`
              }
            }
          ]
        }
      ],
      //_tokens: 300,
    });

    const conteudoResposta = conclusaoChat.choices[0].message.content;
    console.log("\n--- Resposta obtida: ---");
    console.log(conteudoResposta);
    console.log("-------------------------\n");
    return conteudoResposta.trim().substring(0, 5);

  } catch (erro) {
    console.error("Ocorreu um erro ao chamar a API da OpenAI:");
    console.error(erro.message);
  }
}

verificarCaptcha();

module.exports = { verificarCaptcha };
