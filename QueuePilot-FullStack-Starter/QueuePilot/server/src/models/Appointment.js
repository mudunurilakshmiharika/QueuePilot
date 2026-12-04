import mongoose from 'mongoose';
const schema = new mongoose.Schema({
 customer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
 business:{type:mongoose.Schema.Types.ObjectId,ref:'Business',required:true,index:true},
 service:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true},
 appointmentDate:{type:String,required:true,index:true},tokenNumber:{type:Number,required:true},
 status:{type:String,enum:['waiting','called','serving','completed','skipped','cancelled'],default:'waiting'},
 estimatedWaitMinutes:{type:Number,default:0},notes:{type:String,default:'',maxlength:300}
},{timestamps:true});
schema.index({business:1,appointmentDate:1,tokenNumber:1},{unique:true});
export default mongoose.model('Appointment',schema);
