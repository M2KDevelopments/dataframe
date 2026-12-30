import type { TableDrawflow } from "./types";

/**
 * Save Project
 * @param projectname 
 * @param tables 
 * @returns 
 */
export function saveProject(projectname: string, tables: TableDrawflow[]) {
    return window.localStorage.setItem('dataframe', JSON.stringify({ name: projectname, tables }))
}

/**
 * Get Project from JSON file
 * @returns 
 */
export function getProject() {
    const data = window.localStorage.getItem('dataframe');
    if (!data) return { name: "DataFrame", tables: [] as TableDrawflow[] }
    return JSON.parse(data) as {
        name: string, tables: TableDrawflow[]
    };
}