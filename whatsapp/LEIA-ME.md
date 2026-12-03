# WhatsApp da OZZ pela Evolution API (avisos de leitura)

O portal manda os avisos de leitura pelo WhatsApp usando a **Evolution API** (programa gratuito, não oficial).
Ela roda num computador do escritório, conectada ao WhatsApp da OZZ pelo QR Code, como o WhatsApp Web.
O portal (Google) chega até ela por um túnel do **ngrok** (endereço fixo e gratuito).

> Não é oficial do WhatsApp: existe risco de bloqueio do número. Mande só os avisos, sem disparos em massa.

## 1. Preparar o computador (uma vez)
1. Instale o **Docker Desktop** (docker.com → Download for Windows). Na instalação, deixe marcado **WSL 2**. Reinicie se pedir.
2. No Docker Desktop: **Settings → General → Start Docker Desktop when you sign in** (ligado).
3. Windows: **Configurações → Sistema → Energia** → nunca suspender quando ligado na tomada (no horário de trabalho o PC precisa ficar acordado).

## 2. Túnel do ngrok (uma vez)
1. Crie uma conta grátis em **ngrok.com**.
2. No painel: **Your Authtoken** → copie o token.
3. No painel: **Domains** → pegue o domínio grátis (algo como `nome-aleatorio.ngrok-free.app`).

## 3. Subir a Evolution API
1. Copie esta pasta `whatsapp` para o computador (ex.: `C:\ozz-whatsapp`).
2. Copie `.env.exemplo` para `.env` e troque tudo que tem **TROQUE**:
   - `NGROK_AUTHTOKEN` e `NGROK_DOMINIO` (passo 2);
   - `SERVER_URL` = `https://` + o domínio;
   - `AUTHENTICATION_API_KEY` = uma senha longa e aleatória (ex.: gere uma com 40 letras e números);
   - `POSTGRES_PASSWORD` e a mesma senha dentro de `DATABASE_CONNECTION_URI`.
3. Abra o **Terminal** nessa pasta (botão direito → Abrir no Terminal) e rode:
   ```
   docker compose up -d
   ```
4. Teste: abra `http://localhost:8080` no navegador; deve aparecer uma mensagem de boas-vindas da Evolution.

## 4. Conectar o WhatsApp da OZZ
1. Abra o painel: `http://localhost:8080/manager` e entre com a `AUTHENTICATION_API_KEY`.
2. **Create instance** (Nova instância) com o nome **ozz**, tipo **Baileys**.
3. Clique na instância → **QR Code**. No celular da OZZ: **WhatsApp → Aparelhos conectados → Conectar aparelho** → leia o QR Code.
4. O status deve ficar **open / conectado**.

## 5. Ligar no portal (Apps Script)
No editor do Apps Script do portal → **Configurações do projeto → Propriedades do script → Adicionar**:

| Propriedade | Valor |
|---|---|
| `EVO_URL` | `https://seu-dominio.ngrok-free.app` |
| `EVO_KEY` | a mesma `AUTHENTICATION_API_KEY` do `.env` |
| `EVO_INSTANCIA` | `ozz` (só se usar outro nome) |

Depois rode a função **autorizar** uma vez no editor (o script passa a acessar a internet e criar acionadores) e publique a **Nova versão** do script.

## 6. No portal
Clientes → **Avisos de leitura** → o selo deve mostrar **WhatsApp conectado**.
- Em cada usina: **Avisar ▾ → 👥 Escolher grupo** (liga a usina ao grupo dela).
- **📤 Enviar no grupo** manda na hora e pinta a célula de laranja.
- **⚙️ WhatsApp → Enviar automático** manda sozinho nos dias úteis a partir da hora escolhida.
- Todo envio fica na aba **Avisos WhatsApp** da planilha do portal.

## Problemas comuns
- **"o computador do WhatsApp está desligado ou o túnel parou"**: ligue o PC / abra o Docker Desktop. Para ver o que está rodando: `docker compose ps`.
- **WhatsApp desconectado**: abra `http://localhost:8080/manager` e leia o QR Code de novo.
- **Atualizar a Evolution**: `docker compose pull` e depois `docker compose up -d`.
