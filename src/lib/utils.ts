import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

import { defaultPreferences } from "../Consts"
import { getTranslationNode } from "./translations.ts";

/**
 * Utility function to merge class names
 * @param inputs - Class names to merge
 * @returns Merged class names as a string
 * @example
 * ```ts
 * import { cn } from "@/lib/utils"
 * const className = cn("bg-red-500", "text-white", { "font-bold": true })
 * // className will be "bg-red-500 text-white font-bold"
 * ```
 */

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}


/**
 * Capitalizes the first letter of a string, each word, or the first letter of each sentence.
 * @param str
 * @param mode - The mode to use for capitalization.
 * Can be 'words', 'sentences', or 'first'.
 * Default is 'first'.
 *
 * @returns The capitalized string
 * @example
 * ```ts
 * import { uCFirst } from "@/lib/utils"
 * const capitalized = uCFirst("hello world")
 * // capitalized will be "Hello world"
 *
 * const capitalizedWords = uCFirst("hello world", "words")
 * // capitalizedWords will be "Hello World"
 *
 * const capitalizedSentences = uCFirst("hello world. how are you?", "sentences")
 * // capitalizedSentences will be "Hello world. How are you?"
 * ```
 */
export const uCFirst = (str: string, mode: 'words' | 'sentences' | 'first' = 'first') => {
    switch (mode) {
        case 'words':
            return str.replace(/\b\w/g, char => char.toUpperCase());
        case 'sentences':
            return str.replace(/(^\s*\w|[.!?]\s*\w)/g, char => char.toUpperCase());
        case 'first':
        default:
            return str.charAt(0).toUpperCase() + str.slice(1);
    }
};

/**
 * Turns a slug-style value into a readable label: separators become spaces and
 * the first letter is capitalized.
 *
 * @example
 * ```ts
 * humanize("progress-sync") // "Progress sync"
 * humanize("reading_stats") // "Reading stats"
 * ```
 */
export const humanize = (str: string) => uCFirst(str.replace(/[-_]+/g, ' '));


/**
 * Utility function to get the translation for a given key and locale
 *
 * In the future this will likely be replaced with `react-intl` or `react-i18next`
 * @param key
 * @param locale
 * @returns The translation for the given key and locale as a string
 * @example
 * ```ts
 * import { useTranslation } from "@/lib/utils"
 * const translation = useTranslation("ui.greeting", "it");
 * // translation would be "Ciao"
 * ```
 */
export const useTranslation = (key: string, locale: string = 'en') => {
    return getTranslationNode(key, locale);
};

/**
 * Utility function to get the translation for a given key and locale with tokens.
 *
 * See `/contributing/using-translations` for more information on how to use tokens.
 *
 * In the future this will likely be replaced with `react-intl` or `react-i18next`
 *
 * @param key
 * @param locale
 * @param tokens
 * @returns The translation for the given key and locale with tokens replaced
 * @example
 * ```ts
 * import { useTokenTranslation } from "@/lib/utils"
 * const name = "John";
 * const translation = useTokenTranslation("ui.token_greeting", "it", { "name": () => name });
 * // with "Ciao <name/>" (or "Ciao <name></name>"), translation would be "Ciao John"
 * ```
 */
export const useTokenTranslation = (key: string, locale: string = 'en', tokens: object) => {
    let node = getTranslationNode(key, locale);

    if (typeof node === 'string') {
        Object.entries(tokens).forEach(([key, value]) => {
            // <key/> for a plain value, <key>text</key> to wrap text ({chunks} in the replacement)
            const tokenRegex = new RegExp("<" + key + "\\s*/>|<" + key + ">(.*?)</" + key + ">", 'g');
            node = node.replace(tokenRegex, (_: string, chunks: string = '') =>
                value(chunks).replace('{chunks}', chunks));
        });

        return node;
    }
}

/**
 * Get the user preference from local storage<br>
 * This is used to store the user's theme, component settings, etc.<br>
 * Local storage is only available in the React components
 * @param key
 * @returns The user preference for the given key as a string
 */
export const getPreference = (key: string) => {
    if (typeof window !== 'undefined') {
        const preference = localStorage.getItem(key);

        if (preference) {
            return JSON.parse(preference);
        }

        return getDefaultPreference(key);
    }

    return getDefaultPreference(key);
}

/**
 * Get the default value for a given key<br>
 * This is used when the user preference is not set
 * @param key
 */
export const getDefaultPreference = (key: string) => {
    if (key in defaultPreferences) {
        // @ts-ignore TS7053 implicitly has an 'any' type
        return defaultPreferences[key];
    }

    return null;
}


/**
 * Set the user preference in local storage<br>
 * Local storage is only available in the React components
 * @param key
 * @param value
 */
export const setPreference = (key: string, value: any) => {
    if (typeof window !== 'undefined') {
        localStorage.setItem
            (key, JSON.stringify(value));
    }
}

/**
 * Remove the user preference from local storage<br>
 * Local storage is only available in the React components
 * @param key
 */
export const removePreference = (key: string) => {
    if (typeof window !== 'undefined') {
        localStorage.removeItem(key);
    }
}

/** Deterministic avatar hue from a name, so it's stable across builds. */
export function hueFromName(name: string): number {
    let h = 0;
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
    return h;
}

export function getCategoryIcon(category: string): string {
    const icons: Record<string, string> = {
        'Browser Extension': '🧩',
        'Mobile App': '📱',
        'Web App': '🌐',
        'CLI Tool': '⌨️',
        'E-ink Display': '📊',
        'Home Automation': '🏠',
        'Desktop App': '💻',
        Widget: '📊',
        Integration: '🔗',
        Automation: '⚡',
        Other: '📦',
    };
    return icons[category] || '📦';
}
