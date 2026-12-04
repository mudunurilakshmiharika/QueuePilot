import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {connectDB} from './config/db.js';
import User from './models/User.js';
import Business from './models/Business.js';
import Service from './models/Service.js';
await connectDB();
let business=await Business.findOne({name:'QueuePilot Demo Clinic'});
if(!business)business=await Business.create({name:'QueuePilot Demo Clinic',category:'Clinic',description:'A sample business for testing QueuePilot queue workflows.',address:'Demo address',phone:'0000000000'});
const services=[
 {name:'General Consultation',durationMinutes:15,price:300},
 {name:'Follow-up Visit',durationMinutes:10,price:150},
 {name:'Basic Health Check',durationMinutes:20,price:500}
];
for(const s of services)await Service.updateOne({business:business._id,name:s.name},{$set:{...s,business:business._id}},{upsert:true});
const email='admin@queuepilot.demo',password='QueuePilot@123';
let admin=await User.findOne({email});
if(!admin)admin=await User.create({name:'Demo Business Admin',email,password:await bcrypt.hash(password,12),role:'business_admin',business:business._id});
console.log('Seed complete. Demo admin:',email,'Password:',password);
await mongoose.disconnect();
