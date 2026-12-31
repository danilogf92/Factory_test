import {useEffect,useState,useCallback} from "react";

// No solapar consultas; conservar el último dato con aviso de antigüedad.
// Reiniciar el efecto cancela la lectura previa, nunca un trabajo del harness.
export function usePolling(load,intervalMs=0) {
  const [revision,setRevision]=useState(0);
  const [state,setState]=useState({data:null,error:null,updatedAt:null,loading:true});
  const refresh=useCallback(()=>setRevision(n=>n+1),[]);
  useEffect(()=>{
    let active=true,timer;
    const controller=new AbortController();
    async function poll(){
      try {
        setState(old=>({...old,loading:true}));
        const data=await load(controller.signal);
        if(active)setState({data,error:null,updatedAt:new Date(),loading:false});
      } catch(error) {
        if(active)setState(old=>({...old,error:error.message,loading:false}));
      } finally {
        if(active && intervalMs>0)timer=setTimeout(poll,intervalMs);
      }
    }
    void poll();
    return ()=>{active=false;controller.abort();clearTimeout(timer);};
  },[load,intervalMs,revision]);
  return {...state,refresh};
}
