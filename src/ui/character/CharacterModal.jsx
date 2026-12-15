import React, { useState } from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { WARDROBE_CATALOG } from '@/game/data/characters/wardrobeData';

export function CharacterModal() {
  const { gameManager, state } = useGame();
  const initialTab = state.activeModal?.payload?.tab === 'wardrobe' ? 'wardrobe' : 'wardrobe';
  const [tab, setTab] = useState(initialTab);

  if (state.activeModal?.name !== 'character') return null;

  const P = state.player;
  const relations = [
    ['Kabir', 'Childhood Friend', P.flags.kabir],
    ['Maya', 'Urban Explorer', P.flags.maya],
    ['Rahul', 'Logistics Broker', P.flags.rahul],
    ['Vikram', 'Street Racer', P.flags.vikram],
    ['Sharma Ji', 'Dairy & Kirana Owner', P.flags.sharma],
  ];

  return (
    <ContextModal
      title="Arjun · Character"
      subtitle={`Age 22 · Panipat · Reputation ${P.rep} · ₹${P.money.toLocaleString('en-IN')}`}
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <div className="btc-tabs">
        <button
          type="button"
          className={`btc-tab ${tab === 'wardrobe' ? 'is-active' : ''}`}
          onClick={() => setTab('wardrobe')}
        >
          Appearance & Wardrobe
        </button>
        <button
          type="button"
          className={`btc-tab ${tab === 'profile' ? 'is-active' : ''}`}
          onClick={() => setTab('profile')}
        >
          Profile & Contacts
        </button>
      </div>

      {tab === 'wardrobe' ? (
        <div className="btc-wardrobe-groups">
          {Object.entries(WARDROBE_CATALOG).map(([groupName, group]) => (
            <div key={groupName} className="btc-wardrobe-group">
              <div className="btc-wardrobe-label">
                <span>{groupName}</span>
                <span className="btc-dim">{group.category}</span>
              </div>
              <div className="btc-option-chips">
                {group.options.map((opt, idx) => {
                  const owned = opt.price === 0 || P.owned.includes(group.key + idx);
                  const equipped = (P.outfit[group.key] || 0) === idx;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      className={`btc-choice-chip ${equipped ? 'is-active' : ''}`}
                      onClick={() => gameManager.selectOutfitOption(groupName, idx)}
                    >
                      {opt.hex && (
                        <span className="btc-swatch" style={{ background: opt.hex }} />
                      )}
                      <span>{opt.label}</span>
                      {!owned && <span className="btc-chip-price">₹{opt.price}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="btc-profile-section">
          <div className="btc-summary-strip">
            <div className="btc-summary-card">
              <div>
                <span>Reputation</span>
                <strong>{P.rep}</strong>
              </div>
            </div>
            <div className="btc-summary-card">
              <div>
                <span>Missions Done</span>
                <strong>{P.done.length}</strong>
              </div>
            </div>
            <div className="btc-summary-card">
              <div>
                <span>Landmarks</span>
                <strong>{P.marks.length} / 5</strong>
              </div>
            </div>
          </div>

          <div className="btc-section-heading">KNOWN CONTACTS</div>
          <div className="btc-kv-list">
            {relations.map(([name, role, met]) => (
              <div key={name} className="btc-kv-row">
                <div>
                  <strong>{name}</strong>
                  <div className="btc-dim" style={{ fontSize: 12 }}>{role}</div>
                </div>
                <span className={met ? 'btc-ok' : 'btc-dim'}>{met ? 'Met' : 'Not met'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </ContextModal>
  );
}
