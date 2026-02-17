# Arquitetura e Guia de Setup - Sistema de Processamento de Vídeos

Este documento descreve a arquitetura de microsserviços baseada em DDD (Domain-Driven Design) para o projeto FIAP X e fornece um guia completo para setup, execução e uso da aplicação.

---

## 1. Arquitetura da Solução

A solução é composta por 4 microsserviços principais, cada um representando um Bounded Context (Contexto Delimitado) do DDD, que se comunicam de forma assíncrona através de um message broker (RabbitMQ).

### 1.1. Visão Geral

```
┌─────────────────────────────────────────────────────────────────────┐
│                         USUÁRIO                                      │
└────────────────────────┬────────────────────────────────────────────┘
                         │
                         ▼
        ┌────────────────────────────────┐
        │      API GATEWAY (3000)        │
        │   - Upload de vídeos           │
        │   - Listar vídeos              │
        │   - Download de resultados     │
        └────────┬───────────────────────┘
                 │
        ┌────────▼──────────────┐
        │   RabbitMQ (5672)     │
        │   - video.uploaded    │
        │   - video.processed   │
        └────────┬──────────────┘
                 │
     ┌───────────┴──────────────┐
     │                          │
     ▼                          ▼
┌──────────────────┐    ┌──────────────────────┐
│ PROCESSING       │    │ NOTIFICATION         │
│ WORKER (3002)    │    │ WORKER (3003)        │
│                  │    │                      │
│ - FFmpeg         │    │ - Enviar emails      │
│ - Extrair frames │    │ - Notificar usuário  │
│ - Criar ZIP      │    │ - Log de eventos     │
│ - Upload S3      │    │                      │
└──────────────────┘    └──────────────────────┘
     │                          │
     └───────────┬──────────────┘
                 │
        ┌────────▼──────────────┐
        │   S3 / MinIO (9000)   │
        │   - Vídeos originais  │
        │   - Frames em ZIP     │
        └───────────────────────┘
```

### 1.2. Bounded Contexts (Microsserviços)

| Serviço                 | Bounded Context              | Responsabilidades                                                                                                                                    |
| :---------------------- | :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **IAM Service**         | Identity & Access Management | - Registrar e autenticar usuários<br>- Gerenciar perfis (roles)<br>- Emitir e validar tokens JWT                                                     |
| **API Gateway (fiapx)** | Video Management             | - Ponto de entrada da API<br>- Orquestrar upload de vídeos<br>- Listar status e gerenciar vídeos<br>- Fornecer endpoint para download                |
| **Processing Worker**   | Video Processing             | - Consumir eventos de novos vídeos<br>- Orquestrar o processamento com FFmpeg<br>- Extrair frames e compactar em ZIP<br>- Atualizar status da tarefa |
| **Notification Worker** | Notifications                | - Consumir eventos de conclusão<br>- Enviar emails de notificação<br>- Registrar status de entrega                                                   |

### 1.3. Fluxo de Dados (Upload de Vídeo com Notificação por Email)

1.  **Usuário** envia um vídeo para o `POST /videos/upload` no **API Gateway**.
2.  O **API Gateway** valida o token JWT com o **IAM Service**.
3.  O **API Gateway** faz o upload do vídeo bruto para o **MinIO/S3**.
4.  O **API Gateway** salva os metadados do vídeo (ID, usuário, **userEmail**, status `PENDING`) em seu banco de dados **PostgreSQL**.
5.  O **API Gateway** publica um evento `video.uploaded` no **RabbitMQ** (com **userEmail**).
6.  O **Processing Worker** consome o evento da fila.
7.  O **Processing Worker** cria uma tarefa de processamento com **userEmail**.
8.  O **Processing Worker** envia **Email PENDING** ao usuário.
9.  O **Processing Worker** baixa o vídeo do **MinIO/S3** para uma pasta temporária.
10. O **Processing Worker** envia **Email PROCESSING** ao usuário.
11. O **Processing Worker** usa **FFmpeg** para extrair os frames.
12. O **Processing Worker** cria um arquivo `.zip` com os frames.
13. O **Processing Worker** faz o upload do `.zip` para o **MinIO/S3**.
14. O **Processing Worker** atualiza o status da tarefa para `COMPLETED` em seu banco de dados **PostgreSQL**.
15. O **Processing Worker** envia **Email COMPLETED** com link de download ao usuário.
16. O **Processing Worker** publica um evento `video.processed` no **RabbitMQ** (com **userEmail** e status).
17. O **Notification Worker** consome o evento e registra a notificação.

**Em caso de erro:**

- O **Processing Worker** envia **Email FAILED** com mensagem de erro.
- O **Processing Worker** publica evento com status `FAILED`.
- O **Notification Worker** registra a falha.

---

## 2. Serviço de Notificação por Email

### 2.1. EmailService

O **EmailService** é responsável por enviar emails de notificação em diferentes etapas do processamento.

**Localização:** `apps/processing-worker/src/infrastructure/email/email.service.ts`

**Funcionalidades:**

- Enviar emails com templates HTML formatados
- Suportar diferentes status: PENDING, PROCESSING, COMPLETED, FAILED
- Tratamento de erros com retry automático
- Logging estruturado

**Exemplo de uso:**

```typescript
await this.emailService.sendVideoStatusEmail({
  userEmail: 'user@example.com',
  videoName: 'meu-video.mp4',
  status: 'COMPLETED',
  downloadUrl: 'https://storage.example.com/downloads/video-123.zip',
});
```

### 2.2. Configuração Gmail SMTP

**Variáveis de ambiente necessárias:**

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=seu-email@gmail.com
SMTP_PASSWORD=sua-senha-de-app-de-16-caracteres
SMTP_FROM=seu-email@gmail.com
```

**Como obter as credenciais:**

1. Ativar autenticação de dois fatores em [myaccount.google.com](https://myaccount.google.com)
2. Gerar uma "Senha de app" em [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Copiar a senha de 16 caracteres e adicionar ao `.env`

### 2.3. Templates de Email

O **EmailService** fornece templates HTML para cada status:

#### Email PENDING

```
Assunto: 📹 Vídeo "seu-video.mp4" recebido
Conteúdo: Seu vídeo foi recebido com sucesso. Estamos processando...
```

#### Email PROCESSING

```
Assunto: ⚙️ Vídeo "seu-video.mp4" em processamento
Conteúdo: Seu vídeo está sendo processado. Este processo pode levar alguns minutos...
```

#### Email COMPLETED

```
Assunto: ✅ Vídeo "seu-video.mp4" processado com sucesso!
Conteúdo: Seu vídeo foi processado! Os frames foram extraídos e compactados.
Link de download: [LINK]
```

#### Email FAILED

```
Assunto: ❌ Erro ao processar vídeo "seu-video.mp4"
Conteúdo: Infelizmente, ocorreu um erro ao processar seu vídeo.
Erro: [MENSAGEM DE ERRO]
```

---

## 3. Guia de Setup e Execução

Siga estes passos para configurar e rodar o ambiente de desenvolvimento completo.

### 3.1. Pré-requisitos

- **Docker** e **Docker Compose**: Para orquestrar a infraestrutura.
- **Node.js** v18+ e **NPM**: Ambiente de execução dos serviços.
- **FFmpeg**: Ferramenta para processamento de vídeo. (Instale com `brew install ffmpeg` no macOS ou `sudo apt-get install ffmpeg` no Ubuntu).
- **Git**: Para versionamento de código.
- **Gmail**: Conta Google para configurar SMTP.

### 3.2. Configuração do Ambiente

1.  **Clone o repositório** para sua máquina local.

2.  **Crie o arquivo `.env`** na raiz do projeto, copiando o conteúdo do `.env.example`. Este arquivo centraliza todas as variáveis de ambiente.

    ```bash
    cp .env.example .env
    ```

3.  **Configure as credenciais do Gmail** no `.env`:

    ```env
    SMTP_HOST=smtp.gmail.com
    SMTP_PORT=587
    SMTP_SECURE=false
    SMTP_USER=seu-email@gmail.com
    SMTP_PASSWORD=sua-senha-de-app-de-16-caracteres
    SMTP_FROM=seu-email@gmail.com
    ```

4.  **Verifique as variáveis no `.env`**, especialmente as portas dos bancos de dados, para garantir que não há conflitos com serviços rodando em sua máquina.

### 3.3. Iniciando a Infraestrutura

Com o Docker, suba todos os serviços de infraestrutura de uma vez.

```bash
# Inicia todos os containers em background
docker-compose up -d
```

**O que será iniciado:**

| Serviço                 | Porta Exposta | URL de Acesso          | Credenciais               |
| :---------------------- | :------------ | :--------------------- | :------------------------ |
| PostgreSQL (IAM)        | `5432`        | -                      | `postgres`/`postgres`     |
| PostgreSQL (Gateway)    | `5433`        | -                      | `postgres`/`postgres`     |
| PostgreSQL (Processing) | `5434`        | -                      | `postgres`/`postgres`     |
| RabbitMQ                | `15672`       | http://localhost:15672 | `guest`/`guest`           |
| MinIO (S3)              | `9001`        | http://localhost:9001  | `minioadmin`/`minioadmin` |
| Redis                   | `6379`        | -                      | -                         |
| Grafana                 | `3004`        | http://localhost:3004  | `admin`/`admin`           |
| Prometheus              | `9090`        | http://localhost:9090  | -                         |

### 3.4. Preparando as Aplicações

1.  **Instale as dependências** de todos os microsserviços.

    ```bash
    npm install
    ```

2.  **Instale o nodemailer** para suporte a email:

    ```bash
    npm install nodemailer
    npm install --save-dev @types/nodemailer
    ```

3.  **Crie o bucket no MinIO**:
    - Acesse http://localhost:9001.
    - Faça login com `minioadmin`/`minioadmin`.
    - Clique em "Create Bucket" e crie um bucket com o nome `fiapx-videos` (ou o nome que estiver no seu `.env`).

### 3.5. Executando os Microsserviços

Abra um terminal para cada serviço que deseja executar.

```bash
# Terminal 1: Rodar o IAM Service
npx nx serve iam-service

# Terminal 2: Rodar o API Gateway (fiapx)
npx nx serve fiapx

# Terminal 3: Rodar o Processing Worker
npx nx serve processing-worker

# Terminal 4: Rodar o Notification Worker (quando implementado)
npx nx serve notification-worker
```

**Para rodar todos de uma vez:**

```bash
npx nx run-many --target=serve
```

---

## 4. Guia de Uso da API

Após rodar a infraestrutura e os serviços, você pode interagir com a API.

### 4.1. Documentação Interativa (Swagger)

- **IAM Service**: http://localhost:3001/api/docs
- **API Gateway**: http://localhost:3000/api/docs

Use a interface do Swagger para testar os endpoints de forma visual e interativa.

### 4.2. Fluxo via cURL

**1. Registre um usuário:**

```bash
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "StrongPassword123!",
    "passwordConfirmation": "StrongPassword123!"
  }'
```

**2. Faça login para obter o token JWT:**

```bash
curl -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "StrongPassword123!"
  }'
```

> Copie o `accessToken` da resposta.

**3. Faça o upload de um vídeo:**

> Substitua `<SEU_TOKEN>` pelo token obtido e `video.mp4` pelo caminho do seu arquivo de vídeo.

```bash
curl -X POST http://localhost:3000/videos/upload \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -F "file=@/path/to/your/video.mp4"
```

**Resposta esperada:**

```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "fileName": "550e8400-e29b-41d4-a716-446655440000-1707500000000.mp4",
    "originalFileName": "video.mp4",
    "fileSize": 5242880,
    "mimeType": "video/mp4",
    "status": "PENDING",
    "createdAt": "2024-02-09T10:00:00.000Z",
    "updatedAt": "2024-02-09T10:00:00.000Z"
  },
  "message": "Vídeo enviado com sucesso e adicionado à fila de processamento"
}
```

**4. Verifique os emails sendo enviados:**

- **Email PENDING**: Recebido imediatamente após upload
- **Email PROCESSING**: Recebido quando o processamento inicia
- **Email COMPLETED**: Recebido quando o processamento termina (com link de download)
- **Email FAILED**: Recebido se houver erro

**5. Verifique o status e os logs:**

- **Logs do Processing Worker**: Você verá o progresso do processamento.
- **Interface do RabbitMQ**: Acompanhe as mensagens passando pelas filas.
- **Interface do MinIO**: Veja o vídeo original e o arquivo `.zip` processado aparecerem.

**6. Liste seus vídeos:**

```bash
curl -X GET http://localhost:3000/videos \
  -H "Authorization: Bearer <SEU_TOKEN>"
```

**7. Baixe o resultado (quando estiver `COMPLETED`):**

```bash
curl -X GET http://localhost:3000/videos/<VIDEO_ID>/download \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -o processed_frames.zip
```

---

## 5. Monitoramento e Troubleshooting

### 5.1. Verificar se os emails estão sendo enviados

**Logs do Processing Worker:**

```
📧 Email PENDING enviado para: user@example.com
📧 Email PROCESSING enviado para: user@example.com
📧 Email COMPLETED enviado para: user@example.com
```

### 5.2. Problemas Comuns

#### ❌ "Invalid login: 535-5.7.8 Username and password not accepted"

**Solução:**

1. Verifique se a autenticação de dois fatores está **ativada**
2. Verifique se você gerou uma **senha de app** (não é sua senha normal do Google)
3. Verifique se copiou a senha **sem espaços**

#### ❌ "connect ECONNREFUSED 127.0.0.1:587"

**Solução:**

1. Verifique a conexão de internet
2. Verifique se `SMTP_HOST` está correto: `smtp.gmail.com`
3. Verifique se `SMTP_PORT` está correto: `587`

#### ❌ Emails não estão sendo recebidos

**Solução:**

1. Verifique os logs do Processing Worker
2. Verifique se o email está na pasta de spam
3. Verifique se as credenciais do Gmail estão corretas no `.env`

---

## 6. Estrutura de Pastas

```
fiapx-video-processing/
├── apps/
│   ├── iam-service/
│   │   └── src/
│   │       ├── domain/
│   │       ├── application/
│   │       └── infrastructure/
│   ├── fiapx/
│   │   └── src/
│   │       ├── domain/
│   │       ├── application/
│   │       └── infrastructure/
│   ├── processing-worker/
│   │   └── src/
│   │       ├── domain/
│   │       ├── application/
│   │       └── infrastructure/
│   │           ├── email/
│   │           │   ├── email.service.ts
│   │           │   └── email.module.ts
│   │           ├── database/
│   │           ├── messaging/
│   │           └── storage/
│   └── notification-worker/
│       └── src/
├── libs/
│   └── shared/
│       └── src/
├── docker-compose.yml
├── .env.example
├── .env (não commitar)
└── package.json
```

---
