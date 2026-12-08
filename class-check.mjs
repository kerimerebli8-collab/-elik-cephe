import { chromium } from '/home/ubuntu/celikcephe/node_modules/playwright/index.mjs'
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
const p=await b.newPage({viewport:{width:1280,height:720}})
await p.goto('http://127.0.0.1:3000/',{waitUntil:'domcontentloaded'})
await p.waitForFunction(() => document.body.dataset.screen === 'title',null,{timeout:120000})
await p.locator('.screen-title button').last().click(); await p.waitForTimeout(200)
console.log(await p.evaluate(()=>({screen:document.body.dataset.screen, cls:document.querySelector('.screen-about')?.className, anim:getComputedStyle(document.querySelector('.credit-card')).animation, opacity:getComputedStyle(document.querySelector('.credit-card')).opacity})))
await b.close()
