import {defineConfig} from '@playwright/test';
import {existsSync} from 'node:fs';
const edge=existsSync('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe')||existsSync('C:/Program Files/Microsoft/Edge/Application/msedge.exe');
export default defineConfig({
 testDir:'tests',
 testMatch:'**/*.spec.ts',
 workers:1,
 use:{baseURL:'http://127.0.0.1:3002',channel:edge?'msedge':undefined},
 webServer:{command:'node --import tsx tests/e2e-server.ts',url:'http://127.0.0.1:3002/api/v1/catalog',reuseExistingServer:false}
});
