import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
export default function BoxPicker({value,options,onChange,label='Choose Box / shelf\u00a0'}:{value:string;options:string[];onChange:(value:string)=>void;label?:string}) {
  const [open,setOpen]=useState(false);
  return <Popover open={open} onOpenChange={setOpen}><PopoverTrigger asChild><Button type="button" variant="outline" role="combobox" aria-label={label} aria-expanded={open} className="w-full justify-between min-w-0"><span className="truncate">{value || label}</span><ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" /></Button></PopoverTrigger><PopoverContent className="w-[min(360px,calc(100vw-3rem))] p-0" align="start"><Command><CommandInput placeholder="Search boxes…" /><CommandList><CommandEmpty>No matching boxes</CommandEmpty>{options.map(box=><CommandItem key={box} value={box} onSelect={()=>{onChange(box);setOpen(false);}}><Check className={`mr-2 h-4 w-4 ${value===box?'opacity-100':'opacity-0'}`} /><span className="break-words">{box}</span></CommandItem>)}</CommandList></Command></PopoverContent></Popover>;
}
