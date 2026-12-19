import { performance } from 'node:perf_hooks';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { searchEmoji, emojiCount } from '../src/index.js';
const queries = ['s','su','sus','tsund','き','きま','きまず','とうと','嘘','おすし','lmao','hilarious','no cap','zqzwxx','caffee','☕'];
for (let i=0;i<1000;i++) searchEmoji(queries[i%queries.length]);
const times = [];
for (let i=0;i<5000;i++){const t=performance.now();searchEmoji(queries[i%queries.length]);times.push(performance.now()-t);}
times.sort((a,b)=>a-b);
const code = Buffer.concat(['data.js','aliases.js','engine.js','index.js'].map(f=>readFileSync(new URL('../src/'+f,import.meta.url))));
console.log(JSON.stringify({node:process.version,cases:times.length,emojiCount,rawBytes:code.length,gzipBytes:gzipSync(code).length,p50ms:times[2500],p95ms:times[4750],p99ms:times[4950]},null,2));
