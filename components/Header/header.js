import Head from 'next/head'

// next/head only picks up tags that are its direct children, so the tags
// live here inside <Head> instead of being wrapped by it in the page.
const Header = () => {
    return (
        <Head>
            <title>File2PNG</title>
            <meta name="description" content="Convert any file to image" />
            <link rel="icon" href="/favicon.ico" />
        </Head>
    )
}

export default Header
