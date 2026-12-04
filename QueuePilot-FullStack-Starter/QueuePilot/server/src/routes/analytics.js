import {Router} from 'express';
import Appointment from '../models/Appointment.js';
import {protect,allowRoles} from '../middleware/auth.js';
import {todayLocal} from '../utils/date.js';
const router=Router();
router.get('/overview',protect,allowRoles('business_admin','super_admin'),async(req,res,next)=>{try{
 const businessId=req.user.role==='super_admin'?req.query.businessId:req.user.business?._id;
 if(!businessId)return res.status(400).json({message:'Admin is not linked to a business.'});
 const date=todayLocal(),base={business:businessId,appointmentDate:date};
 const [total,waiting,completed,active]=await Promise.all([
 Appointment.countDocuments(base),
 Appointment.countDocuments({...base,status:'waiting'}),
 Appointment.countDocuments({...base,status:'completed'}),
 Appointment.countDocuments({...base,status:{$in:['called','serving']}})
 ]);
 res.json({overview:{total,waiting,completed,active,date}});
}catch(e){next(e);}});
export default router;
