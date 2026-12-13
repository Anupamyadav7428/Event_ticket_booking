const API_URL=import.meta.env.VITE_API_URL||"http://localhost:5000/api";
export async function apiRequest(path,{token,method="GET",body,signal}={}){
 const headers={Accept:"application/json"};if(body!==undefined)headers["Content-Type"]="application/json";if(token)headers.Authorization=`Bearer ${token}`;
 const response=await fetch(`${API_URL}${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal});
 const payload=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(payload.message||"Something went wrong. Please try again.");error.status=response.status;error.details=payload.errors||[];throw error;}return payload;
}
export function buildEventQuery(f){const p=new URLSearchParams();if(f.query?.trim())p.set("q",f.query.trim());if(f.category&&f.category!=="all")p.set("category",f.category);if(f.startDate)p.set("startDate",f.startDate);if(f.endDate)p.set("endDate",f.endDate);if(f.minPrice!=="")p.set("minPrice",f.minPrice);if(f.maxPrice!=="")p.set("maxPrice",f.maxPrice);const q=p.toString();return q?`/events/search?${q}`:"/events";}
