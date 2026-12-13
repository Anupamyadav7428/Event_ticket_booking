const API_URL=import.meta.env.VITE_API_URL||"http://localhost:5000/api";
export async function apiRequest(path,{token,method="GET",body,signal}={}){
 const headers={Accept:"application/json"};if(body!==undefined)headers["Content-Type"]="application/json";if(token)headers.Authorization=`Bearer ${token}`;
 const response=await fetch(`${API_URL}${path}`,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal});
 const payload=await response.json().catch(()=>({}));if(!response.ok){const error=new Error(payload.message||"Something went wrong. Please try again.");error.status=response.status;error.details=payload.errors||[];throw error;}return payload;
}
export function buildEventQuery(filters = {}) {
 const params = new URLSearchParams();
 if (filters.query?.trim()) params.set("q", filters.query.trim());
 if (filters.category && filters.category !== "all") params.set("category", filters.category);
 if (filters.startDate) params.set("startDate", filters.startDate);
 if (filters.endDate) params.set("endDate", filters.endDate);
 if (filters.minPrice !== undefined && filters.minPrice !== "") params.set("minPrice", filters.minPrice);
 if (filters.maxPrice !== undefined && filters.maxPrice !== "") params.set("maxPrice", filters.maxPrice);
 const query = params.toString();
 return query ? `/events/search?${query}` : "/events";
}
