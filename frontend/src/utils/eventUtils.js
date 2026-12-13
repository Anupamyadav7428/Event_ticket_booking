export function filterEvents(events, filters = {}) {
 const {query="",category="all",maxPrice=""}=filters, q=query.trim().toLowerCase();
 return events.filter(e=>(!q||[e.name,e.venue,e.category,e.eventCode].filter(Boolean).some(v=>v.toLowerCase().includes(q)))&&(category==="all"||e.category===category)&&(maxPrice===""||Number(e.ticketPrice)<=Number(maxPrice)));
}
export function getEventState(event,now=new Date()){if(new Date(event.date).getTime()<=now.getTime())return "started";if(Number(event.seatsAvailable)<=0)return "sold-out";return "available";}
export function isEventBookable(event,now=new Date()){return getEventState(event,now)==="available";}
export function formatCurrency(value){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(value)||0);}
export function formatEventDate(value){return new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(value));}
