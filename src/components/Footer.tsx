import { ActionIcon, Tooltip } from '@mantine/core';
import { Maximize2Icon, RefreshCw, ZoomInIcon, ZoomOutIcon } from 'lucide-react';

interface ICanvaActions {
    onZoomOut: Function,
    onZoomIn: Function,
    onZoomReset: Function,
    onZoomRefresh: Function

}

const Footer = (props: ICanvaActions) => {
    return (
        <footer className='w-full h-8 fixed bottom-0 left-0 bg-gray-700 flex flex-col p-2 justify-center items-start  z-10'>
            <div className="flex w-full items-center">
                <p className='text-xs text-white text-start px-4 w-full'>Data Frame</p>
                <div className='w-full'></div>
                <div className='tour-zoom flex gap-2 justify-end items-center  px-4'>
                    <Tooltip label="Zoom in">
                        <ActionIcon size={"sm"} radius={"lg"} color='white' variant='outline' onClick={() => props.onZoomIn()}>
                            <ZoomInIcon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom out">
                        <ActionIcon size={"sm"} radius="lg" color='white' variant='outline' onClick={() => props.onZoomOut()}>
                            <ZoomOutIcon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom reset">
                        <ActionIcon size={"sm"} radius="lg" color='white' variant='outline' onClick={() => props.onZoomReset()}>
                            <Maximize2Icon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom refresh">
                        <ActionIcon size={"sm"} radius="lg" color='white' variant='outline' onClick={() => props.onZoomRefresh()}>
                            <RefreshCw size={15} />
                        </ActionIcon>
                    </Tooltip>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
