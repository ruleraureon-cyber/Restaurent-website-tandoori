// Turns a stored change into one plain sentence for "What just happened".
import { gbp } from './rules.js';
import { hm, dayShort, cap } from './util.js';
export function describe(D, { kind, a }) {
  const s = D.sittings.get(a.sitting), o = D.orders.get(a.order || (kind === 'order' ? a.id : '')), t = s ? 'table ' + s.tables.join(' + ') : '', who = o ? o.sitting ? 'table ' + (D.sittings.get(o.sitting)?.tables.join(' + ') || '') : o.name : t || 'an earlier order', staff = D.staff.get(a.staff || a.id)?.name || 'someone';
  return ({
    seat: () => `Seated ${a.name || 'a walk-in'} at table ${a.tables.join(' + ')}, party of ${a.party}`, move: () => `Moved guests to table ${a.tables.join(' + ')}`, leave: () => `${cap(t) || 'A table'} left without ordering`,
    order: () => `Took an order for ${a.type === 'table' ? t || 'a table' : a.name}`, status: () => a.to === 'done' ? `Finished the order for ${who}` : `Order for ${who} is ${a.to}`, void: () => `Took a dish off the order for ${who}`, unsend: () => `Took back the order for ${who}`,
    disc: () => a.pct ? `Took ${a.pct}% off the bill for ${who}` : `Removed the discount for ${who}`, pay: () => `${cap(who)} paid ${gbp(a.amt)} by ${a.how}`, unpay: () => 'Undid a payment', refund: () => `Refunded ${gbp(a.amt)}`,
    book: () => `Booked ${a.name}, party of ${a.party}, ${dayShort(a.day)} at ${hm(a.time)}`, bookstate: () => `${D.bookings.get(a.id)?.name || 'A booking'} ${{ cancelled: 'was cancelled', noshow: 'did not come', booked: 'is booked again' }[a.state] || 'was updated'}`,
    soldout: () => `${D.items.get(a.id)?.name} is ${a.off ? 'sold out' : 'back on sale'}`, count: () => `Counted ${D.stock.get(a.id)?.name.toLowerCase()}: ${a.amount}`, stockline: () => `Changed the stock line for ${a.name}`, item: () => `Saved ${a.name} on the menu at ${gbp(a.price)}`,
    tables: () => 'Rearranged the tables', settings: () => 'auto' in a ? `Turned automation ${a.auto ? 'on' : 'off'}` : 'Changed the settings', staff: () => a.active === false ? `Removed ${a.name} from the staff` : `Saved ${a.name}'s staff details`, shift: () => 'Corrected a shift', rota: () => `${staff}: ${a.shift.toLowerCase()} on ${dayShort(a.day)}`,
    ask: () => a.title, answer: () => { const q = D.asks.get(a.id); return `Said ${a.ok ? 'yes' : 'no'}: ${q?.title || a.title || 'a request'}`; }, supply: () => `Put ${a.qty} ${D.stock.get(a.stock)?.name.toLowerCase()} on the buying list`, arrive: () => `Counted in ${D.supplies.get(a.id)?.qty || ''} ${D.stock.get(D.supplies.get(a.id)?.stock)?.name.toLowerCase() || 'a delivery'}`,
    message: () => a.state === 'answered' ? `Answered ${a.name}` : `Noted a message from ${a.name}`, person: () => `Saved a note about ${a.name || 'a customer'}`,
  }[kind] || (() => ''))();
}
