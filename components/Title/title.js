import styles from '../../styles/Home.module.css'

const Title = () => {
    return (
        <>
            <h1 className={styles.title}>
                Convert a File to Image!
      </h1>

            <p className={styles.description}>
                Get started by uploading a file. Its bytes become the pixels of a PNG,
                and the PNG can be turned back into the same file.
      </p>
        </>
    )
}

export default Title
