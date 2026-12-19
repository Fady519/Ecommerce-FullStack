import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../services/api';
import { formatPrice } from '../../lib/store';

const EMPTY = { code: '', description: '', kind: 'percent', value: '', minSubtotal: '0', expiresAt: '', maxUses: '' };

/** Admin: discount codes. A used code can't be deleted (orders keep it), only switched off. */
export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  const load = () => api.admin.getCoupons().then(setCoupons).catch(() => toast.error('Could not load the coupons'));
  useEffect(() => { load(); }, []);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    const value = Number(form.value);
    if (!form.code.trim() || !value) { toast.error('Enter a code and a discount'); return; }
    setSaving(true);
    try {
      await api.admin.createCoupon({
        code: form.code.trim(),
        description: form.description.trim(),
        percentOff: form.kind === 'percent' ? value : null,
        amountOff: form.kind === 'amount' ? value : null,
        minSubtotal: Number(form.minSubtotal) || 0,
        expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
        maxUses: form.maxUses ? Number(form.maxUses) : null,
      });
      toast.success(`Coupon ${form.code.toUpperCase()} created`);
      setForm(EMPTY);
      load();
    } catch (err) {
      toast.error(err?.errors ? Object.values(err.errors).flat().join(' • ') : (err?.message || 'Could not create the coupon'));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (c) => {
    try {
      await api.admin.setCouponActive(c.id, !c.isActive);
      load();
    } catch (err) {
      toast.error(err?.message || 'Could not update the coupon');
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try {
      await api.admin.deleteCoupon(c.id);
      toast.success(`Coupon ${c.code} deleted`);
      load();
    } catch (err) {
      toast.error(err?.message || 'Could not delete the coupon');
    }
  };

  const describe = (c) => (c.percentOff ? `${c.percentOff}% off` : `${formatPrice(c.amountOff)} off`)
    + (c.minSubtotal > 0 ? ` orders from ${formatPrice(c.minSubtotal)}` : '');

  return (
    <div className="tab_content_view">
      <div className="admin_section_card">
        <div className="admin_section_header"><h2>New discount code</h2></div>
        <form onSubmit={create} className="coupon_form">
          <div className="admin_form_group"><label>Code *</label>
            <input name="code" value={form.code} onChange={set} placeholder="e.g. SUMMER20" maxLength={30} style={{ textTransform: 'uppercase' }} /></div>
          <div className="admin_form_group"><label>Discount *</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <select name="kind" value={form.kind} onChange={set} style={{ maxWidth: 110 }}>
                <option value="percent">% off</option>
                <option value="amount">EGP off</option>
              </select>
              <input name="value" type="number" min="1" max={form.kind === 'percent' ? 90 : 1000000} value={form.value} onChange={set}
                placeholder={form.kind === 'percent' ? '1-90' : 'Amount'} />
            </div></div>
          <div className="admin_form_group"><label>Minimum order (EGP)</label>
            <input name="minSubtotal" type="number" min="0" value={form.minSubtotal} onChange={set} /></div>
          <div className="admin_form_group"><label>Ends on</label>
            <input name="expiresAt" type="date" value={form.expiresAt} onChange={set} /></div>
          <div className="admin_form_group"><label>Max uses</label>
            <input name="maxUses" type="number" min="1" value={form.maxUses} onChange={set} placeholder="No limit" /></div>
          <div className="admin_form_group" style={{ gridColumn: 'span 2' }}><label>Description (shown at checkout)</label>
            <input name="description" value={form.description} onChange={set} maxLength={200} placeholder="e.g. 20% off for the summer" /></div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving…' : 'Create code'}</button>
          </div>
        </form>
      </div>

      <div className="admin_section_card">
        <div className="admin_section_header"><h2>Discount codes ({coupons.length})</h2></div>
        <div className="admin_table_responsive">
          <table className="admin_table">
            <thead>
              <tr><th>Code</th><th>Discount</th><th>Used</th><th>Ends</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const expired = c.expiresAt && new Date(c.expiresAt) < new Date();
                return (
                  <tr key={c.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{c.code}<br /><small style={{ fontFamily: 'inherit', fontWeight: 400, color: 'var(--muted)' }}>{c.description}</small></td>
                    <td>{describe(c)}</td>
                    <td>{c.uses}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                    <td>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString() : '—'}</td>
                    <td>
                      <span className={`status_pill ${!c.isActive || expired ? 'cancelled' : 'delivered'}`}>
                        {!c.isActive ? 'Off' : expired ? 'Expired' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <div className="table_action_btns">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggle(c)}>{c.isActive ? 'Switch off' : 'Switch on'}</button>
                        {c.uses === 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(c)}>Delete</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {coupons.length === 0 && <tr><td colSpan="6" style={{ color: 'var(--muted)' }}>No discount codes yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
