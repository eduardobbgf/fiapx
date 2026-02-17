# Arquitetura e Guia de Setup - Sistema de Processamento de Vídeos

Este documento descreve a arquitetura de microsserviços baseada em DDD (Domain-Driven Design) para o projeto FIAP X e fornece um guia completo para setup, execução e uso da aplicação.

---

## 1. Arquitetura da Solução

A solução é composta por 3 microsserviços principais, cada um representando um Bounded Context (Contexto Delimitado) do DDD, que se comunicam de forma assíncrona através de um message broker (RabbitMQ).

### 1.1. Visão Geral

```mermaid
graph TD
    subgraph Usuário
        U(Cliente HTTP)
    end

    subgraph "API Gateway (fiapx)"
        AG[NestJS App]
        AG_DB[(PostgreSQL)]
    end

    subgraph "IAM Service"
        IAM[NestJS App]
        IAM_DB[(PostgreSQL)]
    end

    subgraph "Processing Worker"
        PW[NestJS App]
        PW_DB[(PostgreSQL)]
    end

    subgraph Infraestrutura
        MQ(RabbitMQ)
        S3(MinIO / S3)
        Cache(Redis)
    end

    U -- HTTPS --> AG
    AG -- HTTPS --> IAM
    AG -- Armazena Vídeo --> S3
    AG -- Salva Metadados --> AG_DB
    AG -- Publica Evento --> MQ

    IAM -- Salva Usuários --> IAM_DB

    MQ -- Entrega Evento --> PW
    PW -- Baixa Vídeo --> S3
    PW -- Salva ZIP --> S3
    PW -- Salva Tarefa --> PW_DB
    PW -- Envia Email --> SMTP[SMTP/Gmail]
    PW -- Publica Evento --> MQ
```

### 1.2. Bounded Contexts (Microsserviços)

| Serviço                 | Bounded Context                  | Responsabilidades                                                                                                                                                                                                                              |
| :---------------------- | :------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **IAM Service**         | Identity & Access Management     | - Registrar e autenticar usuários<br>- Gerenciar perfis (roles)<br>- Emitir e validar tokens JWT                                                                                                                                               |
| **API Gateway (fiapx)** | Video Management                 | - Ponto de entrada da API<br>- Orquestrar upload de vídeos<br>- Listar status e gerenciar vídeos<br>- Fornecer endpoint para download                                                                                                          |
| **Processing Worker**   | Video Processing & Notifications | - Consumir eventos de novos vídeos<br>- Orquestrar o processamento com FFmpeg<br>- Extrair frames e compactar em ZIP<br>- Atualizar status da tarefa<br>- Enviar notificações por email em cada etapa (PENDING, PROCESSING, COMPLETED, FAILED) |

### 1.3. Fluxo de Dados (Upload de Vídeo)

1.  **Usuário** envia um vídeo para o `POST /videos/upload` no **API Gateway**.
2.  O **API Gateway** valida o token JWT com o **IAM Service**.
3.  O **API Gateway** faz o upload do vídeo bruto para o **MinIO/S3**.
4.  O **API Gateway** salva os metadados do vídeo (ID, usuário, status `PENDING`) em seu banco de dados **PostgreSQL**.
5.  O **API Gateway** publica um evento `video.uploaded` no **RabbitMQ**.
6.  O **Processing Worker** consome o evento da fila.
7.  O **Processing Worker** baixa o vídeo do **MinIO/S3** para uma pasta temporária.
8.  O **Processing Worker** usa **FFmpeg** para extrair os frames.
9.  O **Processing Worker** cria um arquivo `.zip` com os frames.
10. O **Processing Worker** faz o upload do `.zip` para o **MinIO/S3**.
11. O **Processing Worker** atualiza o status da tarefa para `COMPLETED` em seu banco de dados **PostgreSQL**.
12. O **Processing Worker** envia um email de conclusão ao usuário com o link de download.
13. O **Processing Worker** publica um evento `video.processed` no **RabbitMQ** (para fins de auditoria).

**Notificações por Email:**

O **Processing Worker** envia emails automáticos em cada etapa:

- **PENDING**: Vídeo recebido com sucesso
- **PROCESSING**: Processamento iniciado
- **COMPLETED**: Vídeo processado com link de download
- **FAILED**: Erro durante o processamento

---

## 2. Guia de Setup e Execução

Siga estes passos para configurar e rodar o ambiente de desenvolvimento completo.

### 2.1. Pré-requisitos

- **Docker** e **Docker Compose**: Para orquestrar a infraestrutura.
- **Node.js** v18+ e **NPM**: Ambiente de execução dos serviços.
- **FFmpeg**: Ferramenta para processamento de vídeo. (Instale com `brew install ffmpeg` no macOS ou `sudo apt-get install ffmpeg` no Ubuntu).
- **Git**: Para versionamento de código.

### 2.2. Configuração do Ambiente

1.  **Clone o repositório** para sua máquina local.

2.  **Crie o arquivo `.env`** na raiz do projeto, copiando o conteúdo do `.env.example`. Este arquivo centraliza todas as variáveis de ambiente.

    ```bash
    cp .env.example .env
    ```

3.  **Verifique as variáveis no `.env`**, especialmente as portas dos bancos de dados, para garantir que não há conflitos com serviços rodando em sua máquina.

### 2.3. Iniciando a Infraestrutura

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
| SMTP (Gmail)            | -             | -                      | Configurado via `.env`    |

### 2.4. Preparando as Aplicações

1.  **Instale as dependências** de todos os microsserviços.

    ```bash
    npm install
    ```

2.  **Crie o bucket no MinIO**:
    - Acesse http://localhost:9001.
    - Faça login com `minioadmin`/`minioadmin`.
    - Clique em "Create Bucket" e crie um bucket com o nome `fiapx-videos` (ou o nome que estiver no seu `.env`).

### 2.5. Executando os Microsserviços

Abra um terminal para cada serviço que deseja executar.

```bash
# Terminal 1: Rodar o IAM Service
npx nx serve iam-service

# Terminal 2: Rodar o API Gateway (fiapx)
npx nx serve fiapx

# Terminal 3: Rodar o Processing Worker
npx nx serve processing-worker


```

**Para rodar todos de uma vez:**

```bash
npx nx run-many --target=serve
```

---

## 3. Guia de Uso da API

Após rodar a infraestrutura e os serviços, você pode interagir com a API.

### 3.1. Documentação Interativa (Swagger)

- **IAM Service**: http://localhost:3001/api/docs
- **API Gateway**: http://localhost:3000/api/docs

Use a interface do Swagger para testar os endpoints de forma visual e interativa.

### 3.2. Fluxo via cURL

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

**4. Verifique o status e os logs:**

- **Logs do Processing Worker**: Você verá o progresso do processamento.
- **Interface do RabbitMQ**: Acompanhe as mensagens passando pelas filas.
- **Interface do MinIO**: Veja o vídeo original e o arquivo `.zip` processado aparecerem.

**5. Liste seus vídeos:**

```bash
curl -X GET http://localhost:3000/videos \
  -H "Authorization: Bearer <SEU_TOKEN>"
```

**6. Baixe o resultado (quando estiver `COMPLETED`):**

> O endpoint de download ainda precisa ser implementado no API Gateway.

```bash
# Exemplo futuro
curl -X GET http://localhost:3000/videos/<VIDEO_ID>/download \
  -H "Authorization: Bearer <SEU_TOKEN>" \
  -o processed_frames.zip
```
