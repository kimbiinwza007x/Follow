'use client';
import { useRef, useState } from 'react';

export function useToast() {
    const [message, setMessage] = useState('');
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    
    function showToast(msg: string) {
        setMessage(msg);
        if (timerRef.current)clearTimeout(timerRef.current);
        timerRef.current = setTimeout (()=> setMessage(''),2000);
    }

  return { toastMessage: message, showToast};
}
