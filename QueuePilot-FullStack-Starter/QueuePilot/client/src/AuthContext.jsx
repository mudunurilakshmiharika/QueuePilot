import {createContext,useContext,useEffect,useState} from 'react';
import api from './api';
const AuthContext=createContext(null);
export function AuthProvider({children}){
 const [user,setUser]=useState(()=>{try{return JSON.parse(localStorage.getItem('qp_user')||'null')}catch{return null}});
 const [loading,setLoading]=useState(Boolean(localStorage.getItem('qp_token')));
 useEffect(()=>{if(!localStorage.getItem('qp_token'))return setLoading(false);api.get('/auth/me').then(r=>save(r.data.user)).catch(()=>logout()).finally(()=>setLoading(false));},[]);
 function save(u){setUser(u);localStorage.setItem('qp_user',JSON.stringify(u));}
 function login(data){localStorage.setItem('qp_token',data.token);save(data.user);}
 function logout(){localStorage.removeItem('qp_token');localStorage.removeItem('qp_user');setUser(null);}
 return <AuthContext.Provider value={{user,loading,login,logout}}>{children}</AuthContext.Provider>;
}
export const useAuth=()=>useContext(AuthContext);
