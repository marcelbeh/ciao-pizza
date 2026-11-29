/** Absolute deadline, no background interval required for offline resumption. */
export function countdownRemaining(timer:{endAt:number|null;remainingMs:number},now:number,maximum:number){return timer.endAt===null?timer.remainingMs:Math.max(0,Math.min(maximum,timer.endAt-now))}
