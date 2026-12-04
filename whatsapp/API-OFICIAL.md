# WhatsApp oficial (API da Meta) para os avisos de leitura

Com a API oficial não há risco de bloqueio por automação. Diferenças em relação à Evolution:
- manda **no privado** do investidor (o CONTATO da aba LEITURA), **não nos grupos**;
- só manda **modelos aprovados** pela Meta (para mudar o texto, crie e aprove um modelo novo);
- é **paga por mensagem** (categoria Utilidade, centavos cada).

## 1. Na Meta (uma vez)
1. **business.facebook.com**: crie o portfólio empresarial da OZZ Energia e faça a **verificação da empresa** (Configurações → Central de segurança).
2. **developers.facebook.com** → Meus apps → **Criar app** → tipo **Empresa** → adicione o produto **WhatsApp**.
   - Para testar já dá para usar o **número de teste** da Meta (manda para até 5 números cadastrados em "Configuração da API").
3. Adicione o número da OZZ (de preferência pela **coexistência** com o app WhatsApp Business, para as respostas continuarem chegando no celular).
4. Cadastre a **forma de pagamento** no WhatsApp Manager.
5. **Token permanente**: business.facebook.com → Configurações → Usuários → **Usuários do sistema** → criar (Admin) → dar acesso ao app e à conta do WhatsApp → **Gerar token** (validade: Nunca; permissões `whatsapp_business_messaging` e `whatsapp_business_management`).

## 2. Os dois modelos (WhatsApp Manager → Modelos de mensagem → Criar)
Categoria **Utilidade**, idioma **Português (BR)**. Os campos precisam ficar **nesta ordem** (é a ordem que o portal manda).

**Nome:** `lembrete_leitura_antes`
```
Olá, {{1}}! 👋 Lembrete da OZZ Energia: a leitura do medidor da usina (UC {{2}}) será na {{3}}, dia {{4}}.
No dia, por favor, responda esta mensagem com os números do visor do medidor (pode ser uma foto). Obrigado!
```
Exemplos para a Meta: {{1}} `Catia Rosana Klusener` · {{2}} `3095286037` · {{3}} `quarta-feira` · {{4}} `09/12/2026`

**Nome:** `lembrete_leitura_dia`
```
Bom dia, {{1}}! Hoje, {{2}}, é o dia da leitura do medidor da usina (UC {{3}}).
Por favor, responda esta mensagem com os números do visor (pode ser uma foto) para lançarmos no site da RGE. Obrigado!
```
Exemplos: {{1}} `Catia Rosana Klusener` · {{2}} `09/12/2026` · {{3}} `3095286037`

O texto pode mudar à vontade, desde que os campos continuem: antes = nome, UC, dia da semana, data · no dia = nome, data, UC.
Usou outro nome de modelo? Coloque em `WA_MODELO_ANTES` / `WA_MODELO_DIA`.

## 3. No Apps Script do portal
**Configurações do projeto → Propriedades do script → Adicionar** (nunca no site, no GitHub ou no chat):

| Propriedade | Valor | Onde achar |
|---|---|---|
| `WA_TOKEN` | o token permanente | passo 1.5 |
| `WA_PHONE_ID` | Phone number ID | developers.facebook.com → app → WhatsApp → Configuração da API |
| `WA_WABA_ID` | ID da conta do WhatsApp Business (opcional, para o portal conferir os modelos) | mesma tela |

Depois: rode a função **autorizar** no editor e publique a **Nova versão** (script 83).

## 4. No portal
Clientes → **Avisos de leitura** → **⚙️ WhatsApp**: deve aparecer "API oficial do WhatsApp ligada", o número e os modelos ✅ aprovados.
- **Avisar ▾ → 📤 Enviar no WhatsApp oficial** manda na hora e pinta a célula de laranja.
- **Enviar automático** manda sozinho nos dias úteis (aviso de fim de semana vai na sexta).
- Tudo fica na aba **Avisos WhatsApp**. Erros comuns aparecem explicados (token expirado, modelo não aprovado, número fora da lista de teste…).
- Celular com 8 dígitos na planilha ganha o 9 na frente automaticamente.

## 5. Avisos dos pedidos de termo (script 87)
O portal avisa no WhatsApp:
- **Termo solicitado** → quem faz o termo (perfis admin, administrativo e ti);
- **Termo devolvido** (PDF pronto para assinar) e **termo recusado** → o vendedor do pedido.

Só recebe quem tem o celular na nova coluna **WhatsApp** da aba **Usuários** (com DDD; quem não quer receber, deixa vazio).
Usa o mesmo WhatsApp dos avisos de leitura (oficial ou Evolution). Se o WhatsApp falhar, o pedido segue normal e o erro fica na aba **Avisos WhatsApp**.

Na API oficial, crie mais três modelos (categoria **Utilidade**, **Português (BR)**, campos nesta ordem):

**Nome:** `termo_solicitado`
```
📝 Novo pedido de Termo de Adesão no portal OZZ.
Vendedor: {{1}}
Cliente: {{2}}
Proposta nº {{3}}
Abra o portal em Pedidos de termo para fazer o termo.
```
Exemplos: {{1}} `João da Silva` · {{2}} `COMERCIAL DE ALIMENTOS WEBER LTDA` · {{3}} `700123`

**Nome:** `termo_devolvido`
```
✅ Olá, {{1}}! O Termo de Adesão de {{2}} (proposta nº {{3}}) está pronto para assinar.
Baixe o PDF no portal em Pedidos de termo e mande ao cliente assinar em assinador.iti.br (gov.br).
```
Exemplos: {{1}} `João` · {{2}} `COMERCIAL DE ALIMENTOS WEBER LTDA` · {{3}} `700123`

**Nome:** `termo_recusado`
```
⚠️ Olá, {{1}}! O pedido de termo de {{2}} (proposta nº {{3}}) foi recusado.
Motivo: {{4}}.
Veja no portal em Pedidos de termo.
```
Exemplos: {{1}} `João` · {{2}} `COMERCIAL DE ALIMENTOS WEBER LTDA` · {{3}} `700123` · {{4}} `o documento está ilegível`

Outros nomes? Coloque em `WA_MODELO_TERMO_PEDIDO`, `WA_MODELO_TERMO_DEVOLVIDO` e `WA_MODELO_TERMO_RECUSADO`.
Com a Evolution API não precisa de modelo: o portal manda o texto direto.
