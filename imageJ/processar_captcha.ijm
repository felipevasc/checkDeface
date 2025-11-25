setBatchMode(true); 
var diretorioCaptcha = "./captcha";
processFile();

eval("script", "System.exit(0);"); 

function processFile() {
    var filename = diretorioCaptcha + File.separator + "1.png";
    print("--- Processando arquivo: " + filename + " ---");
    if (File.exists(filename)) {
        open(filename);
        var originalTitle = getTitle();
        print("--- ID: " + originalTitle + " ---");
        
        run("Split Channels");
        
        selectWindow(originalTitle + " (red)");
        print("--- TITLE: " + getTitle());
        saveAs("Png", diretorioCaptcha + File.separator + "2.png");
        close();

        selectWindow(originalTitle + " (green)");
        print("--- TITLE: " + getTitle() + " ---");
        saveAs("Png", diretorioCaptcha + File.separator + "3.png");
        close();

        selectWindow(originalTitle + " (blue)");
        print("--- TITLE: " + getTitle() + " ---");
        saveAs("Png", diretorioCaptcha + File.separator + "4.png");
        close();

        print("  - Aplicando processamento secundario...");
        applyVerificationProcess(diretorioCaptcha + File.separator + "2.png", diretorioCaptcha + File.separator + "5.png");
        applyVerificationProcess(diretorioCaptcha + File.separator + "3.png", diretorioCaptcha + File.separator + "6.png");
        applyVerificationProcess(diretorioCaptcha + File.separator + "4.png", diretorioCaptcha + File.separator + "7.png");
        print("--- Finalizado: " + filename + " ---");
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
    run("Options...", "iterations=1 count=1 black pad");

    selectImage(idOriginal);
    run("Duplicate...", "silent");
    var idCores = getImageID();
    run("Minimum...", "radius=" + raio);

    selectImage(idCores);
    run("Duplicate...", "silent");
    var idCoresDilatados = getImageID();
    run("Maximum...", "radius=" + raio);

    imageCalculator("AND create", idCoresDilatados, idOriginal);
    var idResultadoParcial = getImageID();

    selectImage(idResultadoParcial);
    run("Invert");

    saveAs("Png", outputPath);
    print("    - Imagem salva em: " + outputPath);

    while (nImages() > 0) {
        selectImage(1);
        close();
    }
}