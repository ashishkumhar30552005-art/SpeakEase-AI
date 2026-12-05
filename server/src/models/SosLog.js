import mongoose from 'mongoose';

const sosSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: String,
    location: { lat: Number, lng: Number, accuracy: Number },
    recipients: [{ _id: false, name: String, phone: String }],
    // "simulated" until a real SMS provider (Twilio, MSG91 ...) is connected.
    status: { type: String, default: 'simulated' }
  },
  { timestamps: true }
);

export default mongoose.model('SosLog', sosSchema);
