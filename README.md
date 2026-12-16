# Achados e Perdidos – IF Baiano (app Android)

App feito para celular Android, com navegação inferior (Início, Buscar, Registrar, Conta), tela cheia, funcionamento offline e ícone próprio. Os dados ficam salvos no próprio aparelho (localStorage).

**Administrador inicial:** `admin@ifbaiano.edu.br` / `admin123` (troque a senha na função `seed()` de `www/app.js` antes de usar).

## Estrutura
```
www/                      o aplicativo (HTML, CSS, JS)
  index.html  style.css  app.js
  manifest.webmanifest    dados de instalação do app
  sw.js                   funcionamento offline
  icons/                  ícones 192, 512 e maskable
capacitor.config.json     configuração para gerar o APK
package.json
```

## Opção A: instalar direto pelo Android (sem APK)
1. Hospede a pasta `www` em um endereço **HTTPS** (GitHub Pages, Netlify, Cloudflare Pages ou o servidor da escola).
2. Abra o endereço no Chrome do Android.
3. Toque em **Instalar** (botão no topo do app) ou em menu ⋮ → **Adicionar à tela inicial**.

Para testar no computador: `cd www && python3 -m http.server 8080` e abra `http://localhost:8080`.

## Opção B: gerar o APK (Android Studio)
Requisitos: Node.js (LTS) e Android Studio instalados.
```
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npx cap add android
npx cap sync android
npx cap open android
```
No Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**. O arquivo gerado fica em `android/app/build/outputs/apk/`.
Depois de qualquer mudança em `www/`, rode `npx cap sync android` de novo.

## Observações
- Os dados não são compartilhados entre aparelhos. Para uso real no campus, é preciso ligar o app a um servidor com banco de dados.
- Ao escolher a foto de um objeto, o Android oferece câmera ou galeria.
