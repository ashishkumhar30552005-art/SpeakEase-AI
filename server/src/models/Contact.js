import mongoose from 'mongoose';

const contactSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    relation: { type: String, default: '', trim: true, maxlength: 40 }
  },
  { timestamps: true }
);

export default mongoose.model('Contact', contactSchema);
