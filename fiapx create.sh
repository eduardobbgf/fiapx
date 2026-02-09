#!/bin/bash

# Script para corrigir jest.config no package.json
# Uso: bash fix-jest-config.sh

set -e

echo "🔧 Corrigindo jest.config no package.json..."

# Verificar se estamos na raiz do projeto
if [ ! -f "package.json" ]; then
  echo "❌ Erro: package.json não encontrado!"
  echo "Execute este script na raiz do projeto"
  exit 1
fi

# Criar backup
cp package.json package.json.backup
echo "✅ Backup criado: package.json.backup"

# Usar Node.js para modificar o package.json
node << 'EOF'
const fs = require('fs');
const path = require('path');

// Ler package.json
const packageJsonPath = path.join(process.cwd(), 'package.json');
const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));

// Remover configuração jest do package.json
if (packageJson.jest) {
  delete packageJson.jest;
  console.log('✅ Configuração jest removida do package.json');
}

// Escrever package.json atualizado
fs.writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
console.log('✅ package.json atualizado');

EOF

# Agora atualizar jest.config.ts em cada app
echo ""
echo "🔧 Atualizando jest.config.ts nos apps..."

# IAM Service
if [ -d "apps/iam-service" ]; then
  cat > apps/iam-service/jest.config.ts << 'JEST_CONFIG'
import type { Config } from 'jest';

const config: Config = {
  displayName: 'iam-service',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
      },
    ],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  moduleNameMapper: {
    '^uuid$': require.resolve('uuid'),
  },
  transformIgnorePatterns: [
    'node_modules/(?!(uuid)/)',
  ],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
  ],
};

export default config;
JEST_CONFIG
  echo "✅ jest.config.ts atualizado em apps/iam-service"
fi

# API Gateway (fiapx)
if [ -d "apps/fiapx" ]; then
  cat > apps/fiapx/jest.config.ts << 'JEST_CONFIG'
import type { Config } from 'jest';

const config: Config = {
  displayName: 'fiapx',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
      },
    ],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  moduleNameMapper: {
    '^uuid$': require.resolve('uuid'),
  },
  transformIgnorePatterns: [
    'node_modules/(?!(uuid)/)',
  ],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
  ],
};

export default config;
JEST_CONFIG
  echo "✅ jest.config.ts atualizado em apps/fiapx"
fi

# Processing Worker
if [ -d "apps/processing-worker" ]; then
  cat > apps/processing-worker/jest.config.ts << 'JEST_CONFIG'
import type { Config } from 'jest';

const config: Config = {
  displayName: 'processing-worker',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]sx?$': [
      'ts-jest',
      {
        tsconfig: '<rootDir>/tsconfig.spec.json',
      },
    ],
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  moduleNameMapper: {
    '^uuid$': require.resolve('uuid'),
  },
  transformIgnorePatterns: [
    'node_modules/(?!(uuid)/)',
  ],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
  ],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
  ],
};

export default config;
JEST_CONFIG
  echo "✅ jest.config.ts atualizado em apps/processing-worker"
fi

echo ""
echo "✅ Tudo corrigido!"
echo ""
echo "Próximos passos:"
echo "  1. npm run test -- --clearCache"
echo "  2. npm run test:cov"
