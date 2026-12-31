const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema({
  filename: String,
  storedName: String,
  mimetype: String,
  size: Number,
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
});

const documentSchema = new mongoose.Schema(
  {
    title: { type: String, default: 'Untitled document' },
    content: { type: String, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sharedWith: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        role: { type: String, enum: ['viewer', 'editor'], default: 'viewer' },
      },
    ],
    attachments: [attachmentSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Document', documentSchema);
