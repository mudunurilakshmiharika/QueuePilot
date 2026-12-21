
import { Router } from 'express';

import Appointment from '../models/Appointment.js';
import Business from '../models/Business.js';
import Service from '../models/Service.js';

import {
  protect,
  allowRoles
} from '../middleware/auth.js';

import { todayLocal } from '../utils/date.js';

const router = Router();

const joins = [
  { path: 'business', select: 'name category address' },
  { path: 'service', select: 'name durationMinutes price' },
  { path: 'customer', select: 'name email phone address' }
];

// CUSTOMER BOOKING
router.post(
  '/',
  protect,
  allowRoles('customer'),
  async (req, res, next) => {
    try {
      const {
        businessId,
        serviceId,
        appointmentDate,
        notes = ''
      } = req.body;

      const date = appointmentDate || todayLocal();

      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        date < todayLocal()
      ) {
        return res.status(400).json({
          message: 'Choose a valid date today or later.'
        });
      }

      const [business, service] = await Promise.all([
        Business.findOne({
          _id: businessId,
          isActive: true
        }),
        Service.findOne({
          _id: serviceId,
          business: businessId,
          isActive: true
        })
      ]);

      if (!business || !service) {
        return res.status(404).json({
          message: 'Business or service not found.'
        });
      }

      // Sequential token allocation for the current MVP
      const last = await Appointment.findOne({
        business: businessId,
        appointmentDate: date
      })
        .sort({ tokenNumber: -1 })
        .select('tokenNumber');

      const tokenNumber = (last?.tokenNumber || 0) + 1;

      const ahead = await Appointment.countDocuments({
        business: businessId,
        appointmentDate: date,
        status: {
          $in: ['waiting', 'called', 'serving']
        }
      });

      const appointment = await Appointment.create({
        customer: req.user._id,
        business: businessId,
        service: serviceId,
        appointmentDate: date,
        tokenNumber,
        estimatedWaitMinutes: ahead * service.durationMinutes,
        notes
      });

      const result = await Appointment.findById(
        appointment._id
      ).populate(joins);

      req.io?.to(`business:${businessId}`).emit(
        'queue-updated',
        {
          businessId,
          reason: 'new-booking'
        }
      );

      req.io?.to(`user:${req.user._id}`).emit(
        'appointment-updated',
        {
          appointmentId: appointment._id
        }
      );

      res.status(201).json({
        appointment: result
      });
    } catch (error) {
      next(error);
    }
  }
);

// CUSTOMER APPOINTMENTS
router.get(
  '/mine',
  protect,
  allowRoles('customer'),
  async (req, res, next) => {
    try {
      const appointments = await Appointment.find({
        customer: req.user._id
      })
        .populate(joins)
        .sort({
          appointmentDate: -1,
          tokenNumber: -1
        });

      res.json({ appointments });
    } catch (error) {
      next(error);
    }
  }
);

// BUSINESS OWNER TODAY'S APPOINTMENTS
router.get(
  '/business/today',
  protect,
  allowRoles('business_admin', 'super_admin'),
  async (req, res, next) => {
    try {
      const businessId =
        req.user.role === 'super_admin'
          ? req.query.businessId
          : req.user.business?._id;

      if (!businessId) {
        return res.status(400).json({
          message: 'Admin is not linked to a business.'
        });
      }

      const appointments = await Appointment.find({
        business: businessId,
        appointmentDate: todayLocal(),
        status: { $ne: 'cancelled' }
      })
        .populate(joins)
        .sort({ tokenNumber: 1 });

      res.json({ appointments });
    } catch (error) {
      next(error);
    }
  }
);

// CANCEL APPOINTMENT
router.patch(
  '/:id/cancel',
  protect,
  allowRoles('customer'),
  async (req, res, next) => {
    try {
      const appointment = await Appointment.findOne({
        _id: req.params.id,
        customer: req.user._id
      });

      if (!appointment) {
        return res.status(404).json({
          message: 'Appointment not found.'
        });
      }

      if (appointment.status !== 'waiting') {
        return res.status(400).json({
          message: 'Only waiting appointments can be cancelled.'
        });
      }

      appointment.status = 'cancelled';
      await appointment.save();

      req.io?.to(`business:${appointment.business}`).emit(
        'queue-updated',
        {
          businessId: String(appointment.business),
          reason: 'cancelled'
        }
      );

      res.json({
        message: 'Appointment cancelled.'
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
