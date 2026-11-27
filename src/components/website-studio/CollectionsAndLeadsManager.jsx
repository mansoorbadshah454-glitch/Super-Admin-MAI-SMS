import React, { useState } from 'react';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase';
import {
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  Star,
  Video,
  FileText,
  Users,
  Upload,
  Loader2,
  MessageCircle,
  CheckCircle2,
  Briefcase,
  Search,
  X,
} from 'lucide-react';

const inputStyle = {
  width: '100%',
  padding: '8px 11px',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '13px',
  outline: 'none',
  backgroundColor: '#FFFFFF',
  color: '#0F172A',
  boxSizing: 'border-box',
};

const labelStyle = {
  display: 'block',
  fontSize: '11.5px',
  fontWeight: 700,
  color: '#475569',
  marginBottom: '4px',
};

const cardStyle = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '12px',
  padding: '16px',
  boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
};

const LEAD_STATUSES = [
  { value: 'new', label: 'New Lead', bg: '#DBEAFE', color: '#1D4ED8' },
  { value: 'contacted', label: 'Contacted', bg: '#FEF3C7', color: '#B45309' },
  { value: 'demo_scheduled', label: 'Demo Scheduled', bg: '#E0E7FF', color: '#4338CA' },
  { value: 'converted', label: 'Converted (Subscribed)', bg: '#D1FAE5', color: '#047857' },
  { value: 'lost', label: 'Closed / Lost', bg: '#FEE2E2', color: '#B91C1C' },
];

export default function CollectionsAndLeadsManager({
  activeTab,
  reviews,
  videos,
  posts,
  leads,
  bdos,
  onNotify,
}) {
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Review Form
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [reviewForm, setReviewForm] = useState({
    name: '',
    role: 'Principal',
    schoolName: '',
    city: '',
    rating: 5,
    quote: '',
    avatarUrl: '',
    published: true,
    order: 1,
  });

  // Video Form (Principal Feedback Videos)
  const [editingVideoId, setEditingVideoId] = useState(null);
  const [videoForm, setVideoForm] = useState({
    title: '',
    category: '',
    duration: '02:00',
    videoUrl: '',
    thumbnailUrl: '',
    description: '',
    published: true,
    order: 1,
  });

  // Blog Post Form
  const [editingPostId, setEditingPostId] = useState(null);
  const [postForm, setPostForm] = useState({
    title: '',
    category: 'School Growth',
    excerpt: '',
    content: '',
    coverUrl: '',
    author: 'Mai SMS Editorial Team',
    publishedAt: new Date().toISOString().slice(0, 10),
    published: true,
  });

  // Leads filters
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState('all');

  const uploadMedia = async (file, folder) => {
    if (!file) return '';
    setUploading(true);
    try {
      const storageRef = ref(storage, `website_media/${folder}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      onNotify?.('Image uploaded successfully!', 'success');
      return url;
    } catch (err) {
      console.error('Upload error:', err);
      onNotify?.(`Upload failed: ${err.message}`, 'error');
      return '';
    } finally {
      setUploading(false);
    }
  };

  // --- REVIEWS CRUD ---
  const saveReview = async (e) => {
    e.preventDefault();
    if (!reviewForm.name.trim() || !reviewForm.quote.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...reviewForm,
        rating: Number(reviewForm.rating) || 5,
        order: Number(reviewForm.order) || 1,
        updatedAt: serverTimestamp(),
      };
      if (editingReviewId) {
        await updateDoc(doc(db, 'website_reviews', editingReviewId), payload);
        onNotify?.('Review updated live!', 'success');
      } else {
        await addDoc(collection(db, 'website_reviews'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify?.('New principal review published!', 'success');
      }
      setEditingReviewId(null);
      setReviewForm({
        name: '',
        role: 'Principal',
        schoolName: '',
        city: '',
        rating: 5,
        quote: '',
        avatarUrl: '',
        published: true,
        order: reviews.length + 1,
      });
    } catch (err) {
      onNotify?.(`Error saving review: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  // --- VIDEOS CRUD ---
  const saveVideo = async (e) => {
    e.preventDefault();
    if (!videoForm.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...videoForm,
        order: Number(videoForm.order) || 1,
        updatedAt: serverTimestamp(),
      };
      if (editingVideoId) {
        await updateDoc(doc(db, 'website_videos', editingVideoId), payload);
        onNotify?.('Video updated live!', 'success');
      } else {
        await addDoc(collection(db, 'website_videos'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify?.('Demo video published!', 'success');
      }
      setEditingVideoId(null);
      setVideoForm({
        title: '',
        category: 'Principal Portal',
        duration: '03:00',
        videoUrl: '',
        thumbnailUrl: '',
        description: '',
        published: true,
        order: videos.length + 1,
      });
    } catch (err) {
      onNotify?.(`Error saving video: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  // --- POSTS CRUD ---
  const savePost = async (e) => {
    e.preventDefault();
    if (!postForm.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        ...postForm,
        updatedAt: serverTimestamp(),
      };
      if (editingPostId) {
        await updateDoc(doc(db, 'website_posts', editingPostId), payload);
        onNotify?.('Blog post updated live!', 'success');
      } else {
        await addDoc(collection(db, 'website_posts'), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        onNotify?.('Blog post published!', 'success');
      }
      setEditingPostId(null);
      setPostForm({
        title: '',
        category: 'School Growth',
        excerpt: '',
        content: '',
        coverUrl: '',
        author: 'Mai SMS Editorial Team',
        publishedAt: new Date().toISOString().slice(0, 10),
        published: true,
      });
    } catch (err) {
      onNotify?.(`Error saving post: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (colName, item) => {
    try {
      await updateDoc(doc(db, colName, item.id), {
        published: !(item.published !== false),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      onNotify?.(`Update failed: ${err.message}`, 'error');
    }
  };

  const removeItem = async (colName, id) => {
    if (!window.confirm('Delete this item permanently?')) return;
    try {
      await deleteDoc(doc(db, colName, id));
      onNotify?.('Deleted successfully.', 'success');
    } catch (err) {
      onNotify?.(`Delete failed: ${err.message}`, 'error');
    }
  };

  // --- LEADS & BDO ASSIGNMENT ---
  const updateLeadField = async (leadId, patch) => {
    try {
      await updateDoc(doc(db, 'website_leads', leadId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      onNotify?.('Lead updated!', 'success');
    } catch (err) {
      onNotify?.(`Could not update lead: ${err.message}`, 'error');
    }
  };

  const assignLeadToBdo = async (leadId, bdoId) => {
    const bdo = bdos.find((b) => b.id === bdoId);
    await updateLeadField(leadId, {
      assignedBdoId: bdo ? bdo.id : '',
      assignedBdoName: bdo ? bdo.name || bdo.email : '',
    });
  };

  // ==================== TAB: REVIEWS ====================
  if (activeTab === 'reviews') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 20, padding: 20, height: '100%', overflowY: 'auto' }}>
        <form onSubmit={saveReview} style={{ ...cardStyle, alignSelf: 'start', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Star size={17} color="#f59e0b" />
              {editingReviewId ? 'Edit Principal Review' : 'Add Principal Review'}
            </h3>
            {editingReviewId && (
              <button type="button" onClick={() => setEditingReviewId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}>
                <X size={16} />
              </button>
            )}
          </div>

          <div>
            <label style={labelStyle}>Principal / Director Name *</label>
            <input style={inputStyle} required value={reviewForm.name} onChange={(e) => setReviewForm({ ...reviewForm, name: e.target.value })} placeholder="e.g. Mr. Tariq Mahmood" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Role</label>
              <input style={inputStyle} value={reviewForm.role} onChange={(e) => setReviewForm({ ...reviewForm, role: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>City</label>
              <input style={inputStyle} value={reviewForm.city} onChange={(e) => setReviewForm({ ...reviewForm, city: e.target.value })} placeholder="Lahore" />
            </div>
          </div>
          <div>
            <label style={labelStyle}>School Name</label>
            <input style={inputStyle} value={reviewForm.schoolName} onChange={(e) => setReviewForm({ ...reviewForm, schoolName: e.target.value })} placeholder="Al-Fajr Grammar High School" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Rating (1–5)</label>
              <select style={inputStyle} value={reviewForm.rating} onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Display Order</label>
              <input type="number" style={inputStyle} value={reviewForm.order} onChange={(e) => setReviewForm({ ...reviewForm, order: e.target.value })} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Review Quote *</label>
            <textarea rows={3} required style={{ ...inputStyle, resize: 'vertical' }} value={reviewForm.quote} onChange={(e) => setReviewForm({ ...reviewForm, quote: e.target.value })} placeholder="What results did this principal achieve with Mai SMS?" />
          </div>
          <div>
            <label style={labelStyle}>Avatar Photo (Optional Upload or URL)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input style={inputStyle} value={reviewForm.avatarUrl} onChange={(e) => setReviewForm({ ...reviewForm, avatarUrl: e.target.value })} placeholder="https://..." />
              <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                {uploading ? <Loader2 size={14} /> : <Upload size={14} />}
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const url = await uploadMedia(e.target.files?.[0], 'reviews');
                  if (url) setReviewForm((prev) => ({ ...prev, avatarUrl: url }));
                }} />
              </label>
            </div>
          </div>
          <button type="submit" disabled={saving} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4f46e5', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
            {saving ? 'Saving...' : editingReviewId ? 'Update Review' : 'Publish Review'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
            Published & Draft Reviews ({reviews.length})
          </h3>
          {reviews.length === 0 && (
            <div style={{ ...cardStyle, color: '#64748B', fontSize: 13 }}>
              No custom Firestore reviews yet (website shows built-in starter reviews until you add your first review here).
            </div>
          )}
          {reviews.map((r) => (
            <div key={r.id} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <strong style={{ fontSize: 14, color: '#0F172A' }}>{r.name}</strong>
                  <span style={{ fontSize: 11.5, color: '#64748B' }}>{r.role} • {r.schoolName} {r.city ? `(${r.city})` : ''}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: r.published !== false ? '#D1FAE5' : '#F1F5F9', color: r.published !== false ? '#047857' : '#64748B' }}>
                    {r.published !== false ? 'Live' : 'Hidden'}
                  </span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: '#334155' }}>“{r.quote}”</p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" title="Toggle Visibility" onClick={() => togglePublish('website_reviews', r)} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  {r.published !== false ? <Eye size={14} color="#059669" /> : <EyeOff size={14} color="#64748B" />}
                </button>
                <button type="button" title="Edit" onClick={() => { setEditingReviewId(r.id); setReviewForm({ ...r }); }} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  <Edit3 size={14} color="#2563EB" />
                </button>
                <button type="button" title="Delete" onClick={() => removeItem('website_reviews', r.id)} style={{ padding: 7, borderRadius: 7, border: '1px solid #FECACA', background: '#FEF2F2', cursor: 'pointer' }}>
                  <Trash2 size={14} color="#DC2626" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== TAB: PRINCIPAL FEEDBACK VIDEOS ====================
  if (activeTab === 'videos') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '380px 1fr', gap: 20, padding: 20, height: '100%', overflowY: 'auto' }}>
        <form onSubmit={saveVideo} style={{ ...cardStyle, alignSelf: 'start', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Video size={17} color="#4f46e5" />
              {editingVideoId ? 'Edit Principal Video Feedback' : 'Add Principal Video Feedback'}
            </h3>
            {editingVideoId && (
              <button type="button" onClick={() => setEditingVideoId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            )}
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', border: '1px solid #BFDBFE', fontSize: 11.5, color: '#1E40AF' }}>
            If there are no published principal videos here, the Video Feedback section stays automatically hidden on the public website.
          </div>
          <div>
            <label style={labelStyle}>Principal Name / Video Title *</label>
            <input style={inputStyle} required value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} placeholder="e.g. Principal Tariq Mahmood — Al-Fajr School" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>School Name / City</label>
              <input style={inputStyle} value={videoForm.category} onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })} placeholder="e.g. Lahore Campus" />
            </div>
            <div>
              <label style={labelStyle}>Duration</label>
              <input style={inputStyle} value={videoForm.duration} onChange={(e) => setVideoForm({ ...videoForm, duration: e.target.value })} placeholder="02:15" />
            </div>
          </div>
          <div>
            <label style={labelStyle}>YouTube / Vimeo / MP4 Video URL</label>
            <input style={inputStyle} value={videoForm.videoUrl} onChange={(e) => setVideoForm({ ...videoForm, videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=..." />
          </div>
          <div>
            <label style={labelStyle}>Thumbnail Image (Upload or URL)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input style={inputStyle} value={videoForm.thumbnailUrl} onChange={(e) => setVideoForm({ ...videoForm, thumbnailUrl: e.target.value })} placeholder="https://..." />
              <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                <Upload size={14} />
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const url = await uploadMedia(e.target.files?.[0], 'videos');
                  if (url) setVideoForm((prev) => ({ ...prev, thumbnailUrl: url }));
                }} />
              </label>
            </div>
          </div>
          <div>
            <label style={labelStyle}>Short Feedback Summary</label>
            <textarea rows={3} style={inputStyle} value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} placeholder="Key highlight from this principal's video testimonial..." />
          </div>
          <button type="submit" disabled={saving} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4f46e5', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
            {saving ? 'Saving...' : editingVideoId ? 'Update Video Feedback' : 'Publish Principal Video'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
            Principal Video Testimonials ({videos.length})
          </h3>
          {videos.length === 0 && (
            <div style={{ ...cardStyle, color: '#64748B', fontSize: 13 }}>
              No principal feedback videos added yet. The Video Feedback section is currently <strong>hidden</strong> on the public website until you publish a video here.
            </div>
          )}
          {videos.map((v) => (
            <div key={v.id} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>{v.title}</div>
                <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                  {v.category} • {v.duration} • {v.videoUrl || 'No URL linked yet'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => togglePublish('website_videos', v)} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  {v.published !== false ? <Eye size={14} color="#059669" /> : <EyeOff size={14} color="#64748B" />}
                </button>
                <button type="button" onClick={() => { setEditingVideoId(v.id); setVideoForm({ ...v }); }} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  <Edit3 size={14} color="#2563EB" />
                </button>
                <button type="button" onClick={() => removeItem('website_videos', v.id)} style={{ padding: 7, borderRadius: 7, border: '1px solid #FECACA', background: '#FEF2F2', cursor: 'pointer' }}>
                  <Trash2 size={14} color="#DC2626" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== TAB: BLOG POSTS ====================
  if (activeTab === 'posts') {
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '420px 1fr', gap: 20, padding: 20, height: '100%', overflowY: 'auto' }}>
        <form onSubmit={savePost} style={{ ...cardStyle, alignSelf: 'start', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={17} color="#06b6d4" />
              {editingPostId ? 'Edit Blog Post' : 'Publish New Post / Announcement'}
            </h3>
            {editingPostId && (
              <button type="button" onClick={() => setEditingPostId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            )}
          </div>
          <div>
            <label style={labelStyle}>Post Headline *</label>
            <input style={inputStyle} required value={postForm.title} onChange={(e) => setPostForm({ ...postForm, title: e.target.value })} placeholder="e.g. How to Stop Fee Leakage in 2026" />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label style={labelStyle}>Category</label>
              <input style={inputStyle} value={postForm.category} onChange={(e) => setPostForm({ ...postForm, category: e.target.value })} />
            </div>
            <div>
              <label style={labelStyle}>Publish Date</label>
              <input type="date" style={inputStyle} value={postForm.publishedAt} onChange={(e) => setPostForm({ ...postForm, publishedAt: e.target.value })} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>Cover Image (Upload or URL)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input style={inputStyle} value={postForm.coverUrl} onChange={(e) => setPostForm({ ...postForm, coverUrl: e.target.value })} placeholder="/images/before-after.jpg" />
              <label style={{ padding: '8px 10px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                <Upload size={14} />
                <input type="file" accept="image/*" hidden onChange={async (e) => {
                  const url = await uploadMedia(e.target.files?.[0], 'posts');
                  if (url) setPostForm((prev) => ({ ...prev, coverUrl: url }));
                }} />
              </label>
            </div>
          </div>
          <div>
            <label style={labelStyle}>Short Excerpt</label>
            <textarea rows={2} style={inputStyle} value={postForm.excerpt} onChange={(e) => setPostForm({ ...postForm, excerpt: e.target.value })} />
          </div>
          <div>
            <label style={labelStyle}>Full Article Content</label>
            <textarea rows={5} style={inputStyle} value={postForm.content} onChange={(e) => setPostForm({ ...postForm, content: e.target.value })} />
          </div>
          <button type="submit" disabled={saving} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#4f46e5', color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: 13 }}>
            {saving ? 'Publishing...' : editingPostId ? 'Update Post' : 'Publish Post'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
            Articles & Feature Updates ({posts.length})
          </h3>
          {posts.map((p) => (
            <div key={p.id} style={{ ...cardStyle, display: 'flex', justifyContent: 'space-between', gap: 14, alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#4f46e5', textTransform: 'uppercase' }}>{p.category} • {p.publishedAt}</div>
                <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A', marginTop: 2 }}>{p.title}</div>
                <p style={{ margin: '4px 0 0', fontSize: 12.5, color: '#64748B' }}>{p.excerpt}</p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" onClick={() => togglePublish('website_posts', p)} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  {p.published !== false ? <Eye size={14} color="#059669" /> : <EyeOff size={14} color="#64748B" />}
                </button>
                <button type="button" onClick={() => { setEditingPostId(p.id); setPostForm({ ...p }); }} style={{ padding: 7, borderRadius: 7, border: '1px solid #CBD5E1', background: '#fff', cursor: 'pointer' }}>
                  <Edit3 size={14} color="#2563EB" />
                </button>
                <button type="button" onClick={() => removeItem('website_posts', p.id)} style={{ padding: 7, borderRadius: 7, border: '1px solid #FECACA', background: '#FEF2F2', cursor: 'pointer' }}>
                  <Trash2 size={14} color="#DC2626" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ==================== TAB: LEADS & BDO PIPELINE ====================
  const filteredLeads = leads.filter((l) => {
    const matchesStatus = leadStatusFilter === 'all' || (l.status || 'new') === leadStatusFilter;
    const q = leadSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (l.principalName || '').toLowerCase().includes(q) ||
      (l.schoolName || '').toLowerCase().includes(q) ||
      (l.phone || '').toLowerCase().includes(q) ||
      (l.city || '').toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div style={{ padding: 20, height: '100%', overflowY: 'auto' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800, color: '#0F172A', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Users size={19} color="#4f46e5" />
            Website Demo & Subscription Leads ({leads.length})
          </h3>
          <p style={{ margin: '3px 0 0', fontSize: 12.5, color: '#64748B' }}>
            Every principal inquiry from the marketing website lands here in real time. Assign directly to your BDOs!
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search size={14} color="#94A3B8" style={{ position: 'absolute', left: 10, top: 10 }} />
            <input
              style={{ ...inputStyle, paddingLeft: 30, width: 230 }}
              value={leadSearch}
              onChange={(e) => setLeadSearch(e.target.value)}
              placeholder="Search school, principal, city..."
            />
          </div>
          <select
            style={{ ...inputStyle, width: 170 }}
            value={leadStatusFilter}
            onChange={(e) => setLeadStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      {filteredLeads.length === 0 ? (
        <div style={{ ...cardStyle, textAlign: 'center', padding: 40, color: '#64748B' }}>
          <CheckCircle2 size={32} color="#94A3B8" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 700, fontSize: 14, color: '#334155' }}>No website leads found</div>
          <div style={{ fontSize: 12.5, marginTop: 4 }}>
            When a principal submits the "Book a 5-Min Demo" form on the website, it will appear here instantly.
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filteredLeads.map((lead) => {
            const st = LEAD_STATUSES.find((s) => s.value === (lead.status || 'new')) || LEAD_STATUSES[0];
            const waDigits = String(lead.phone || '').replace(/[^\d]/g, '');
            return (
              <div key={lead.id} style={{ ...cardStyle, display: 'grid', gridTemplateColumns: '1.5fr 1fr 1fr auto', gap: 16, alignItems: 'center' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 15, color: '#0F172A' }}>{lead.schoolName}</strong>
                    <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: st.bg, color: st.color }}>
                      {st.label}
                    </span>
                    {lead.interestedPlan && (
                      <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: '#F1F5F9', color: '#475569' }}>
                        {lead.interestedPlan}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12.5, color: '#334155', marginTop: 4 }}>
                    <strong>{lead.principalName}</strong> • {lead.phone} {lead.city ? `• ${lead.city}` : ''} • {lead.studentCount || 'N/A'} students
                  </div>
                  {lead.message && (
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 4, fontStyle: 'italic' }}>
                      “{lead.message}”
                    </div>
                  )}
                </div>

                {/* Pipeline Status */}
                <div>
                  <label style={labelStyle}>Lead Status</label>
                  <select
                    style={inputStyle}
                    value={lead.status || 'new'}
                    onChange={(e) => updateLeadField(lead.id, { status: e.target.value })}
                  >
                    {LEAD_STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>

                {/* Assign to BDO */}
                <div>
                  <label style={{ ...labelStyle, display: 'flex', alignItems: 'center', gap: 4 }}>
                    <Briefcase size={12} color="#4f46e5" /> Assigned BDO
                  </label>
                  <select
                    style={inputStyle}
                    value={lead.assignedBdoId || ''}
                    onChange={(e) => assignLeadToBdo(lead.id, e.target.value)}
                  >
                    <option value="">-- Unassigned --</option>
                    {bdos.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name || b.email} {b.territoryCity ? `(${b.territoryCity})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Actions */}
                <div style={{ display: 'flex', gap: 6 }}>
                  {waDigits && (
                    <a
                      href={`https://wa.me/${waDigits}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Message on WhatsApp"
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        background: '#10B981',
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        textDecoration: 'none',
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      <MessageCircle size={14} />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    title="Delete Lead"
                    onClick={() => removeItem('website_leads', lead.id)}
                    style={{ padding: 8, borderRadius: 8, border: '1px solid #FECACA', background: '#FEF2F2', cursor: 'pointer' }}
                  >
                    <Trash2 size={14} color="#DC2626" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
