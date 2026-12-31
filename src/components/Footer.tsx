import { ActionIcon, Tooltip } from '@mantine/core';
import { Maximize2Icon, RefreshCw, ZoomInIcon, ZoomOutIcon } from 'lucide-react';
import { FaGithub } from 'react-icons/fa';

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
                <p className='text-xs text-white text-start px-4 w-full flex gap-2 items-center'>
                    <FaGithub size={18} />
                    <span>Created by</span>
                    <a className='text-cyan-300' href="https://github.com/M2KDevelopments">M2K Dev</a>
                </p>
                <div className='w-full'></div>
                <div className='tour-zoom flex gap-2 justify-end items-center  px-4'>
                    <Tooltip label="Zoom In">
                        <ActionIcon size="md" radius="md" color='dark' variant='filled' onClick={() => props.onZoomIn()}>
                            <ZoomInIcon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom Out">
                        <ActionIcon size="md" radius="md" color='dark' variant='filled' onClick={() => props.onZoomOut()}>
                            <ZoomOutIcon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom Reset">
                        <ActionIcon size="md" radius="md" color='dark' variant='filled' onClick={() => props.onZoomReset()}>
                            <Maximize2Icon size={15} />
                        </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Zoom Refresh">
                        <ActionIcon size="md" radius="md" color='dark' variant='filled' onClick={() => props.onZoomRefresh()}>
                            <RefreshCw size={15} />
                        </ActionIcon>
                    </Tooltip>
                </div>
            </div>
        </footer>
    );
}

export default Footer;
