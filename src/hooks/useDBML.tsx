import { useState } from "react"
import { parseDBML } from "../helpers/dbml";
import { calculateCordinateForTables } from "../helpers/sortingtables";

export default function useDBML() {

    const [dbml, setDBML] = useState("");
    const DBMLInput = () => <pre id="highlighting">
        <textarea id="editing" value={dbml} onChange={e => setDBML(e.target.value)} onBlur={() => null}>
        </textarea>
    </pre>

    return {
        DBMLInput,
        dbml: parseDBML(dbml),
        getTableCoordinates: calculateCordinateForTables
    }


}