/* Preloaded with --import when tracing: registers a loader hook that records
   every ES module file (the Worker and its imports) a test loads. */
import {register} from 'node:module';
if(process.env.TRACE_OUT)register('./esm-hooks.mjs',import.meta.url,{data:{out:process.env.TRACE_OUT}});
