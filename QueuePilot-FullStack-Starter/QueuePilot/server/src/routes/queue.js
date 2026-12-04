import {Router} from 'express';
import Appointment from '../models/Appointment.js';
import {protect,allowRoles} from '../middleware/auth.js';
import {todayLocal} from '../utils/date.js';
const router=Router();
router.get('/:businessId',async(req,res,next)=>{try{
 const date=req.query.date||todayLocal();
 const appointments=await Appointment.find({business:req.params.businessId,appointmentDate:date,status:{$in:['waiting','called','serving']}})
 .populate('service','name durationMinutes').sort({tokenNumber:1}).select('tokenNumber status estimatedWaitMinutes service');
 res.json({appointments});
}catch(e){next(e);}});
router.patch('/manage/:id',protect,allowRoles('business_admin','super_admin'),async(req,res,next)=>{try{
 const allowed=['called','serving','completed','skipped'],status=req.body.status;
 if(!allowed.includes(status))return res.status(400).json({message:'Invalid status.'});
 const a=await Appointment.findById(req.params.id);if(!a)return res.status(404).json({message:'Appointment not found.'});
 if(req.user.role==='business_admin'&&String(req.user.business?._id)!==String(a.business))return res.status(403).json({message:'This is not your business.'});
 a.status=status;await a.save();const businessId=String(a.business);
 req.io.to(`business:${businessId}`).emit('queue-updated',{businessId,reason:'status-changed'});
 req.io.to(`user:${a.customer}`).emit('appointment-updated',{appointmentId:a._id,status});
 res.json({appointment:a});
}catch(e){next(e);}});
router.post('/:businessId/next',protect,allowRoles('business_admin','super_admin'),async(req,res,next)=>{try{
 if(req.user.role==='business_admin'&&String(req.user.business?._id)!==req.params.businessId)return res.status(403).json({message:'This is not your business.'});
 const a=await Appointment.findOne({business:req.params.businessId,appointmentDate:todayLocal(),status:'waiting'}).sort({tokenNumber:1});
 if(!a)return res.status(404).json({message:'No waiting customers.'});
 a.status='called';await a.save();
 req.io.to(`business:${req.params.businessId}`).emit('queue-updated',{businessId:req.params.businessId,reason:'next-called'});
 req.io.to(`user:${a.customer}`).emit('appointment-updated',{appointmentId:a._id,status:'called'});
 res.json({appointment:a});
}catch(e){next(e);}});
export default router;
