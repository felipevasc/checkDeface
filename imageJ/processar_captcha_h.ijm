// Garante que o modo batch esteja ativo desde o início.
setBatchMode(true); 

var diretorioCaptcha = "./captcha";
processFile();

// Encerra o ImageJ ao final do script. Essencial para automação.
eval("script", "System.exit(0);"); 

function processFile() {
    var filename = diretorioCaptcha + File.separator + "1.png";
    print("--- Processando arquivo: " + filename + " ---");

    if (File.exists(filename)) {
        open(filename);
        var originalTitle = getTitle(); // Ainda útil para nomear os arquivos de saída
        print("--- ID: " + originalTitle + " ---");
        
        // Este comando fecha a imagem original e cria 3 novas imagens para os canais.
        run("Split Channels");
        
        // --- MODIFICAÇÃO PRINCIPAL ---
        // Em vez de selecionar por nome de janela, pegamos o ID de cada imagem de canal.
        // A classe WindowManager nos permite acessar as imagens abertas mesmo em modo headless.
        var idRed = WindowManager.getImage(originalTitle + " (red)").getID();
        var idGreen = WindowManager.getImage(originalTitle + " (green)").getID();
        var idBlue = WindowManager.getImage(originalTitle + " (blue)").getID();

        // Processa o canal vermelho
        selectImage(idRed);
        print("--- Processando canal Vermelho (ID: " + getImageID() + ") ---");
        saveAs("Png", diretorioCaptcha + File.separator + "2.png");
        close();

        // Processa o canal verde
        selectImage(idGreen);
        print("--- Processando canal Verde (ID: " + getImageID() + ") ---");
        saveAs("Png", diretorioCaptcha + File.separator + "3.png");
        close();

        // Processa o canal azul
        selectImage(idBlue);
        print("--- Processando canal Azul (ID: " + getImageID() + ") ---");
        saveAs("Png", diretorioCaptcha + File.separator + "4.png");
        close();
        
        // O restante do código já estava bom para o modo headless.
        print("  - Aplicando processamento secundario...");
        applyVerificationProcess(diretorioCaptcha + File.separator + "2.png", diretorioCaptcha + File.separator + "5.png");
        applyVerificationProcess(diretorioCaptcha + File.separator + "3.png", diretorioCaptcha + File.separator + "6.png");
        applyVerificationProcess(diretorioCaptcha + File.separator + "4.png", diretorioCaptcha + File.separator + "7.png");
        print("--- Finalizado: " + filename + " ---");
    } else {
        print("Erro: Arquivo não encontrado: " + filename);
    }
}

function applyVerificationProcess(inputPath, outputPath) {
    var raio = 1;
    if (!File.exists(inputPath)) {
        print("Erro: Arquivo de entrada nao encontrado para processamento secundario: " + inputPath);
        return;
    }
    
    open(inputPath);
    var idOriginal = getImageID();

    run("8-bit");
    setThreshold(0, 254);
    run("Make Binary", "method=Default background=Default");
    // Removido o run("Options...") que pode abrir uma janela. As opções são mantidas na sessão.
    // Para garantir, podemos definir as opções diretamente, se necessário.
    // IJ.run("Options...", "iterations=1 count=1 black pad"); // Funciona em headless

    selectImage(idOriginal);
    run("Duplicate...", "title=temp_min"); // dar um título ajuda a debugar
    var idCores = getImageID();
    run("Minimum...", "radius=" + raio);

    selectImage(idCores);
    run("Duplicate...", "title=temp_max");
    var idCoresDilatados = getImageID();
    run("Maximum...", "radius=" + raio);

    imageCalculator("AND create", idCoresDilatados, idOriginal);
    var idResultadoParcial = getImageID();

    selectImage(idResultadoParcial);
    run("Invert");

    saveAs("Png", outputPath);
    print("    - Imagem salva em: " + outputPath);

    // Loop para fechar todas as imagens abertas nesta função
    while (nImages() > 0) {
        selectImage(1); // Seleciona a primeira imagem na lista
        close();
    }
}