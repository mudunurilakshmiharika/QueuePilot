import 'dotenv/config';
import http from 'http';
import jwt from 'jsonwebtoken';
import {Server} from 'socket.io';
import app from './app.js';
import {connectDB} from './config/db.js';
const server=http.createServer(app),PORT=process.env.PORT||5000;
const origins=(process.env.CLIENT_URL||'http://localhost:5173').split(',').map(s=>s.trim());
const io=new Server(server,{cors:{origin:origins,methods:['GET','POST','PATCH']}});
io.use((socket,next)=>{try{
 const token=socket.handshake.auth?.token;if(!token)return next(new Error('Authentication required'));
 const payload=jwt.verify(token,process.env.JWT_SECRET);socket.userId=payload.id;next();
}catch{next(new Error('Invalid socket token'));}});
io.on('connection',socket=>{
 socket.join(`user:${socket.userId}`);
 socket.on('join-business',id=>{if(typeof id==='string'&&id.length<100)socket.join(`business:${id}`);});
 socket.on('leave-business',id=>{if(typeof id==='string')socket.leave(`business:${id}`);});
});
app.set('io',io);
connectDB().then(()=>server.listen(PORT,()=>console.log(`QueuePilot API listening on ${PORT}`)))
.catch(err=>{console.error('Startup failed:',err.message);process.exit(1);});
