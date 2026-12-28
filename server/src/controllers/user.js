import { User } from '../models/index.js';
import { image, text } from '../utils.js';
import { publicUser } from './auth.js';

// The caller's saved contacts.
export async function listUsers(req, res) {
  const { contacts } = await User.findById(req.user._id).select('+contacts').populate({ path: 'contacts', options: { sort: { name: 1 } } });
  res.json({ users: contacts.map(publicUser) });
}

export async function updateProfile(req, res) {
  req.user.name = text(req.body?.name, 'Name', 50, 2);
  req.user.profileImage = image(req.body?.profileImage);
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}
