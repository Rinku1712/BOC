import React, { useState } from 'react';
import { Wallet, Sparkles, MapPin, Ticket, HeartPulse } from 'lucide-react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { SHOP_GOODS } from '@/game/data/world/shopGoods';

const TABS = ['All', 'Food', 'Groceries', 'Medical', 'Key Items'];

export function InventoryModal() {
  const { gameManager, state } = useGame();
  const [tab, setTab] = useState('All');

  if (state.activeModal?.name !== 'inventory') return null;

  const P = state.player;
  const ownedItems = SHOP_GOODS.filter((g) => (P.inv[g.id] || 0) > 0);
  const filteredItems = ownedItems.filter((g) => tab === 'All' || g.category === tab);

  return (
    <ContextModal
      title="Inventory"
      subtitle={`Cash ₹${P.money.toLocaleString('en-IN')} · Bank ₹${(P.bank || 0).toLocaleString('en-IN')}`}
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <div className="btc-summary-strip">
        <div className="btc-summary-card">
          <Wallet size={15} />
          <div>
            <span>Cash in Hand</span>
            <strong>₹{P.money.toLocaleString('en-IN')}</strong>
          </div>
        </div>
        <div className="btc-summary-card">
          <Sparkles size={15} />
          <div>
            <span>Hidden Orbs</span>
            <strong>{P.orbs.length} / 10</strong>
          </div>
        </div>
        <div className="btc-summary-card">
          <MapPin size={15} />
          <div>
            <span>Landmarks</span>
            <strong>{P.marks.length} / 5</strong>
          </div>
        </div>
      </div>

      <div className="btc-tabs">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`btc-tab ${tab === t ? 'is-active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Key Items' ? (
        <div className="btc-kv-list">
          <div className="btc-kv-row">
            <span><Ticket size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />City Cinema Ticket</span>
            <span className="btc-dim">{P.flags.ticket ? '1 held' : 'None'}</span>
          </div>
          <div className="btc-kv-row">
            <span><Sparkles size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />Blue Energy Orbs</span>
            <span className="btc-dim">{P.orbs.length} / 10 collected</span>
          </div>
          <div className="btc-kv-row">
            <span><MapPin size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />Panipat Landmarks</span>
            <span className="btc-dim">{P.marks.length} / 5 discovered</span>
          </div>
          <div className="btc-kv-row">
            <span>Rahul’s Logistics Contract</span>
            <span className="btc-dim">{P.flags.rahulJob ? 'Accepted' : 'Not taken'}</span>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="btc-empty-state">
          No items in this category yet. Visit <strong>Sharma Dairy</strong>, <strong>Sabzi Mandi</strong>, or{' '}
          <strong>Government Hospital</strong>.
        </div>
      ) : (
        <div className="btc-kv-list">
          {filteredItems.map((item) => (
            <div key={item.id} className="btc-kv-row">
              <div>
                <strong>{item.name}</strong>
                <div className="btc-dim" style={{ fontSize: 12 }}>
                  {item.category} · Quantity: {P.inv[item.id]}
                </div>
              </div>
              {item.edible ? (
                <button
                  type="button"
                  className="btc-pill-btn btc-pill-btn--ok"
                  onClick={() => gameManager.consumeInventoryItem(item.id)}
                >
                  {item.id === 'firstaid' ? (
                    <>
                      <HeartPulse size={13} /> Use
                    </>
                  ) : (
                    'Eat'
                  )}
                </button>
              ) : (
                <span className="btc-dim">× {P.inv[item.id]}</span>
              )}
            </div>
          ))}
        </div>
      )}
    </ContextModal>
  );
}
