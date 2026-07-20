#!/usr/bin/env node
/**
 * SmartEats Development Setup Script
 *
 * Run: node scripts/setup.mjs
 *
 * This script:
 * 1. Validates prerequisites (Node, pnpm, Docker)
 * 2. Installs all dependencies
 * 3. Copies .env.example → .env (if not exists)
 * 4. Starts infrastructure
 * 5. Runs all migrations
 */

import { execSync, exec } from 'child_process';
import { existsSync, copyFileSync } from 'fs';
import { promisify } from 'util';

const execAsync = promisify(exec);

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  bold: '\x1b[1m',
};

function log(level, message) {
  const prefix = {
    info: `${colors.blue}[INFO]${colors.reset}`,
    success: `${colors.green}[✓]${colors.reset}`,
    warn: `${colors.yellow}[WARN]${colors.reset}`,
    error: `${colors.red}[ERROR]${colors.reset}`,
  }[level];
  console.log(`${prefix} ${message}`);
}

function checkCommand(command, name, minVersion) {
  try {
    const result = execSync(`${command} --version`, { encoding: 'utf8' }).trim();
    log('success', `${name}: ${result}`);
    return true;
  } catch {
    log('error', `${name} is not installed. Please install it first.`);
    return false;
  }
}

async function main() {
  console.log(`\n${colors.bold}${colors.blue}🍔 SmartEats Development Setup${colors.reset}\n`);

  // 1. Check prerequisites
  log('info', 'Checking prerequisites...');
  const checks = [
    checkCommand('node', 'Node.js'),
    checkCommand('pnpm', 'pnpm'),
    checkCommand('docker', 'Docker'),
    checkCommand('docker compose', 'Docker Compose'),
  ];

  if (checks.some((c) => !c)) {
    log('error', 'Missing prerequisites. Please install the required tools.');
    process.exit(1);
  }

  // 2. Copy .env if not exists
  if (!existsSync('.env')) {
    copyFileSync('.env.example', '.env');
    log('success', 'Created .env from .env.example — please fill in your API keys!');
  } else {
    log('info', '.env already exists, skipping...');
  }

  // 3. Install dependencies
  log('info', 'Installing dependencies...');
  try {
    execSync('pnpm install', { stdio: 'inherit' });
    log('success', 'Dependencies installed');
  } catch {
    log('error', 'Failed to install dependencies');
    process.exit(1);
  }

  // 4. Start infrastructure
  log('info', 'Starting infrastructure (PostgreSQL, Redis, Kafka, MongoDB, Elasticsearch)...');
  try {
    execSync('docker compose -f docker-compose.infra.yml up -d', { stdio: 'inherit' });
    log('success', 'Infrastructure started');
  } catch {
    log('error', 'Failed to start infrastructure');
    process.exit(1);
  }

  // 5. Wait for services to be healthy
  log('info', 'Waiting for services to be healthy (30s)...');
  await new Promise((resolve) => setTimeout(resolve, 30000));

  // 6. Run migrations
  log('info', 'Running database migrations...');
  try {
    execSync('pnpm run migrate', { stdio: 'inherit' });
    log('success', 'Migrations complete');
  } catch {
    log('warn', 'Some migrations may have failed. Check output above.');
  }

  console.log(`
${colors.bold}${colors.green}✅ Setup Complete!${colors.reset}

Next steps:
  1. Edit ${colors.yellow}.env${colors.reset} and add your API keys (OpenAI, Stripe, etc.)
  2. Run ${colors.yellow}pnpm run dev${colors.reset} to start all services
  3. Open ${colors.yellow}http://localhost:3001/api/docs${colors.reset} for Auth Service Swagger

Service ports:
  Auth Service:         http://localhost:3001
  User Service:         http://localhost:3002
  Restaurant Service:   http://localhost:3003
  Order Service:        http://localhost:3004
  Delivery Service:     http://localhost:3005
  AI Service:           http://localhost:3006
  Notification Service: http://localhost:3007
  Kafka UI:             http://localhost:8080
  Grafana:              http://localhost:3100
`);
}

main().catch(console.error);
