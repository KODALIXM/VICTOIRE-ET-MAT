'use strict';
const cfg=require('./config');
const {createApp}=require('./app');
const app=createApp();
app.server.listen(cfg.PORT,cfg.HOST,()=>console.log('VICTOIRE & MAT — http://'+(cfg.HOST==='0.0.0.0'?'localhost':cfg.HOST)+':'+cfg.PORT+(cfg.ADMIN_TOKEN?' (admin activé)':' (admin désactivé)')));
const stop=()=>{app.close().then(()=>process.exit(0),()=>process.exit(1));};
process.on('SIGINT',stop);process.on('SIGTERM',stop);
