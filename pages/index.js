import { Footer, Header, Title, Upload } from '../components'
import styles from '../styles/Home.module.css'

export default function Home() {
  return (
    <div className={styles.container}>
      <Header />

      <main className={styles.main}>
        <Title />
        <Upload />
      </main>

      <footer className={styles.footer}>
      <Footer/>
      </footer>
    </div >
  )
}
