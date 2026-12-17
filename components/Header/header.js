import Head from 'next/head'

// next/head only picks up tags that are its direct children, so the tags
// live here inside <Head> instead of being wrapped by it in the page.
const Header = () => {
    return (
        <Head>
            <title>File2PNG</title>
            <meta name="description" content="Convert any file to image" />
            <meta name="color-scheme" content="dark" />
            <meta name="theme-color" content="#07090d" />
            <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        </Head>
    )
}

export default Header
