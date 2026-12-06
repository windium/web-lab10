import mongoose from 'mongoose';
import { notInTheFuture, toJSONOptions, wholeNumber } from './toJSON.js';

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'name is required'],
      trim: true,
      minLength: [1, 'name must be 1 to 100 characters'],
      maxLength: [100, 'name must be 1 to 100 characters'],
    },
    born: {
      type: Number,
      min: [1000, 'born must be 1000 or later'],
      validate: [wholeNumber, notInTheFuture],
    },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

// No two authors with the same name. The collation (strength 2) makes the index
// ignore case, so "Ursula K. Le Guin" and "ursula k. le guin" are the same name.
authorSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('Author', authorSchema);
