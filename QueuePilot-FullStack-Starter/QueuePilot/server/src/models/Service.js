import mongoose from 'mongoose';
const schema = new mongoose.Schema({
 business:{type:mongoose.Schema.Types.ObjectId,ref:'Business',required:true,index:true},
 name:{type:String,required:true,trim:true},description:{type:String,default:''},
 durationMinutes:{type:Number,default:15,min:5,max:240},price:{type:Number,default:0,min:0},
 isActive:{type:Boolean,default:true}
},{timestamps:true});
export default mongoose.model('Service',schema);
