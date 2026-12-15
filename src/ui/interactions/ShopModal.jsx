import React from 'react';
import { useGame } from '@/hooks/useGame';
import { ContextModal } from '@/ui/components/ContextModal';
import { FOOD_COURT_ITEMS, SHOP_GOODS } from '@/game/data/world/shopGoods';

const SHOP_META = {
  dairy: { title: 'Sharma Dairy & Kirana', greeting: 'Sharma Ji: “Taaza maal hai, bhaiya!”' },
  mandi: { title: 'Sabzi Mandi', greeting: 'Vendor: “Taaza sabzi, sasta daam, bhaiya!”' },
  supermarket: { title: 'Panipat SuperMart', greeting: 'Welcome to Panipat SuperMart — fresh groceries & snacks.' },
  sweets: { title: 'Bikaner Sweets & Chai Cafe', greeting: 'Fresh Desi Ghee Jalebi, Gulab Jamun, and Lassi!' },
  electronics: { title: 'Arora Mobiles & Electronics', greeting: 'Accessories, earbuds, and power banks in stock.' },
  pharmacy: { title: 'Jeevan Medical & Pharmacy', greeting: 'First-aid kits, tonics, and daily wellness.' },
  books: { title: 'Vidya Pustak Kendra', greeting: 'Local history books and journals.' },
};

export function ShopModal() {
  const { gameManager, state } = useGame();
  if (state.activeModal?.name !== 'shop') return null;

  const shopType = state.activeModal.payload?.shopType || 'dairy';
  const P = state.player;

  if (shopType === 'food') {
    return (
      <ContextModal
        title="Food Court & Refreshments"
        subtitle={`Cash ₹${P.money.toLocaleString('en-IN')}`}
        onClose={() => gameManager.closeModal()}
        width="sm"
      >
        <div className="btc-kv-list">
          {FOOD_COURT_ITEMS.map((item, idx) => (
            <div key={item.name} className="btc-kv-row">
              <div>
                <strong>{item.name}</strong>
                <div className="btc-dim" style={{ fontSize: 12 }}>
                  ₹{item.price} · +{item.st} Stamina {item.hp > 0 ? `· +${item.hp} HP` : ''}
                </div>
              </div>
              <button
                type="button"
                className="btc-pill-btn btc-pill-btn--ok"
                onClick={() => gameManager.eatFoodCourtItem(idx)}
              >
                Eat
              </button>
            </div>
          ))}
        </div>
      </ContextModal>
    );
  }

  const meta = SHOP_META[shopType] || SHOP_META.dairy;
  const items = SHOP_GOODS.filter((g) => g.shop === shopType);

  return (
    <ContextModal
      title={meta.title}
      subtitle={`Cash ₹${P.money.toLocaleString('en-IN')}`}
      onClose={() => gameManager.closeModal()}
      width="md"
    >
      <p className="btc-dim" style={{ marginTop: 0 }}>{meta.greeting}</p>
      <div className="btc-kv-list">
        {items.map((item) => {
          const count = P.inv[item.id] || 0;
          return (
            <div key={item.id} className="btc-kv-row">
              <div>
                <strong>{item.name}</strong>
                <div className="btc-dim" style={{ fontSize: 12 }}>
                  ₹{item.price} · Owned: {count}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btc-pill-btn btc-pill-btn--ok"
                  onClick={() => gameManager.buyShopItem(item.id)}
                >
                  Buy
                </button>
                {item.edible && (
                  <button
                    type="button"
                    className="btc-pill-btn"
                    onClick={() => gameManager.consumeInventoryItem(item.id)}
                  >
                    Eat
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ContextModal>
  );
}
